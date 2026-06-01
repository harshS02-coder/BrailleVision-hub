import base64
import math
import cv2
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="BrailleVision Engine API")

# Configure CORS for local cross-origin development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Robust 6-dot Braille alphabet dictionary matching array sequence:
# [Dot1 (TL), Dot2 (ML), Dot3 (BL), Dot4 (TR), Dot5 (MR), Dot6 (BR)]
BRAILLE_DICT = {
    (1, 0, 0, 0, 0, 0): 'a', (1, 1, 0, 0, 0, 0): 'b', (1, 0, 0, 1, 0, 0): 'c',
    (1, 0, 0, 1, 1, 0): 'd', (1, 0, 0, 0, 1, 0): 'e', (1, 1, 0, 1, 0, 0): 'f',
    (1, 1, 0, 1, 1, 0): 'g', (1, 1, 0, 0, 1, 0): 'h', (0, 1, 0, 1, 0, 0): 'i',
    (0, 1, 0, 1, 1, 0): 'j', (1, 0, 1, 0, 0, 0): 'k', (1, 1, 1, 0, 0, 0): 'l',
    (1, 0, 1, 1, 0, 0): 'm', (1, 0, 1, 1, 1, 0): 'n', (1, 0, 1, 0, 1, 0): 'o',
    (1, 1, 1, 1, 0, 0): 'p', (1, 1, 1, 1, 1, 0): 'q', (1, 1, 1, 0, 1, 0): 'r',
    (0, 1, 1, 1, 0, 0): 's', (0, 1, 1, 1, 1, 0): 't', (1, 0, 1, 0, 0, 1): 'u',
    (1, 1, 1, 0, 0, 1): 'v', (0, 1, 0, 1, 1, 1): 'w', (1, 0, 1, 1, 0, 1): 'x',
    (1, 0, 1, 1, 1, 1): 'y', (1, 0, 1, 0, 1, 1): 'z', (0, 0, 0, 0, 0, 0): ' '
}

class ImagePayload(BaseModel):
    image: str  # Base64 encoded string
    sensitivity: int  # 0 to 100 slider mapping to threshold constants

# def parse_braille_cells(dots, cell_width=45, cell_height=70):
#     """
#     Groups sorted physical dot coordinates into localized 2x3 Braille matrices.
#     """
#     if not dots:
#         return ""
        
#     # Sort primarily by rows, secondarily by columns
#     dots = sorted(dots, key=lambda p: (p[1] // cell_height, p[0]))
    
#     cells = []
#     current_cell_dots = []
    
#     for dot in dots:
#         if not current_cell_dots:
#             current_cell_dots.append(dot)
#         else:
#             # Check if this dot belongs to the current structural row cluster
#             ref_dot = current_cell_dots[0]
#             if abs(dot[1] - ref_dot[1]) < cell_height and abs(dot[0] - ref_dot[0]) < cell_width * 2.5:
#                 current_cell_dots.append(dot)
#             else:
#                 cells.append(current_cell_dots)
#                 current_cell_dots = [dot]
#     if current_cell_dots:
#         cells.append(current_cell_dots)
        
#     translated_text = ""
    
#     for cell in cells:
#         if not cell:
#             continue
#         xs = [p[0] for p in cell]
#         ys = [p[1] for p in cell]
#         min_x, max_x = min(xs), max(xs)
#         min_y, max_y = min(ys), max(ys)
        
#         # Grid parameters
#         w = max(max_x - min_x, 15)
#         h = max(max_y - min_y, 30)
        
#         # 6-dot tracking matrix
#         matrix = [0, 0, 0, 0, 0, 0]
        
#         for (cx, cy) in cell:
#             # Relative placement within the 2x3 spatial grid boundaries
#             rel_x = (cx - min_x) / w if w > 0 else 0
#             rel_y = (cy - min_y) / h if h > 0 else 0
            
#             col = 0 if rel_x < 0.5 else 1
#             if rel_y < 0.35:
#                 row = 0
#             elif rel_y < 0.7:
#                 row = 1
#             else:
#                 row = 2
                
#             # Map index array position
#             if col == 0:
#                 idx = row  # 0, 1, 2
#             else:
#                 idx = row + 3  # 3, 4, 5
                
#             matrix[idx] = 1
            
#         char = BRAILLE_DICT.get(tuple(matrix), "?")
#         translated_text += char
        
#     return translated_text


def parse_braille_cells(dots):
    """
    Highly resilient scale-invariant grouping algorithm for rapid prototyping.
    """
    if not dots or len(dots) < 1:
        return "No dots detected"
        
    # 1. Sort all dots from top to bottom to extract rows dynamically
    dots = sorted(dots, key=lambda p: p[1])
    
    # 2. Dynamically determine average dot spacing to handle camera scaling
    if len(dots) > 1:
        distances = [abs(dots[i][1] - dots[i-1][1]) for i in range(1, len(dots)) if abs(dots[i][1] - dots[i-1][1]) > 2]
        avg_spacing = np.median(distances) if distances else 20
    else:
        avg_spacing = 20

    # 3. Group dots into horizontal structural lines based on the dynamic spacing
    lines = []
    current_line = [dots[0]]
    
    for d in dots[1:]:
        if abs(d[1] - current_line[-1][1]) < (avg_spacing * 2.5):
            current_line.append(d)
        else:
            lines.append(current_line)
            current_line = [d]
    lines.append(current_line)
    
    final_translation = ""
    
    # 4. Process each horizontal row block line by line
    for line in lines:
        if len(line) == 0:
            continue
        # Sort current line from left to right
        line = sorted(line, key=lambda p: p[0])
        
        # Group dots into individual letter cells based on horizontal proximity
        cells = []
        current_cell = [line[0]]
        
        for d in line[1:]:
            if abs(d[0] - current_cell[-1][0]) < (avg_spacing * 3.5):
                current_cell.append(d)
            else:
                cells.append(current_cell)
                current_cell = [d]
        cells.append(current_cell)
        
        previous_cell_max_x = None

        # 5. Decode each isolated cell matrix
        for cell in cells:
            if not cell:
                continue
            xs = [p[0] for p in cell]
            ys = [p[1] for p in cell]
            
            min_x, max_x = min(xs), max(xs)
            min_y, max_y = min(ys), max(ys)

            if previous_cell_max_x is not None:
                gap = min_x - previous_cell_max_x
                if gap > avg_spacing * 2.0:
                    final_translation += " "
            
            w = max(max_x - min_x, 1)
            h = max(max_y - min_y, 1)
            
            matrix = [0, 0, 0, 0, 0, 0]
            
            for (cx, cy) in cell:
                # Calculate percentages across the bounding area
                pct_x = (cx - min_x) / w if w > 0 else 0
                pct_y = (cy - min_y) / h if h > 0 else 0
                
                col = 0 if pct_x <= 0.5 else 1
                if pct_y < 0.33:
                    row = 0
                elif pct_y < 0.66:
                    row = 1
                else:
                    row = 2
                    
                idx = row if col == 0 else row + 3
                matrix[idx] = 1
                
            # Direct dictionary fallback if a dirty layout matches a partial character
            char = BRAILLE_DICT.get(tuple(matrix), "")
            if not char and matrix[0] == 1: # Resilient fallback rule: if top-left dot exists, guess 'a'
                char = 'a'
                
            final_translation += char
            previous_cell_max_x = max_x
        
        final_translation += " " # Add space between line streams
        
    return final_translation.strip()

# @app.post("/api/process-braille")
# async def process_braille(payload: ImagePayload):
#     try:
#         # Clean header data if present
#         header, encoded = payload.image.split(",", 1) if "," in payload.image else ("", payload.image)
#         image_bytes = base64.b64decode(encoded)
#         np_arr = np.frombuffer(image_bytes, dtype=np.uint8)
#         img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        
#         if img is None:
#             raise HTTPException(status_code=400, detail="Invalid graphic frame image content.")
            
#         gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
#         blurred = cv2.GaussianBlur(gray, (5, 5), 0)
        
#         # Map frontend slider directly to adaptive constant properties
#         block_size = 11
#         c_val = max(1, int((payload.sensitivity / 100.0) * 20))
        
#         thresh = cv2.adaptiveThreshold(
#             blurred, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
#             cv2.THRESH_BINARY_INV, block_size, c_val
#         )
        
#         contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
#         detected_dots = []
        
#         for cnt in contours:
#             area = cv2.contourArea(cnt)
#             # Filter criteria matches micro embossed dot dimensions on paper surfaces
#             if 5 < area < 400:
#                 (x, y), radius = cv2.minEnclosingCircle(cnt)
#                 detected_dots.append((int(x), int(y)))
                
#         translated_string = parse_braille_cells(detected_dots)
        
#         return {
#             "success": True,
#             "translated_text": translated_string if translated_string else "No recognizable Braille detected",
#             "dot_count": len(detected_dots)
#         }
#     except Exception as e:
#         return {"success": False, "translated_text": "", "error": str(e)}


@app.post("/api/process-braille")
async def process_braille(payload: ImagePayload):
    try:
        header, encoded = payload.image.split(",", 1) if "," in payload.image else ("", payload.image)
        image_bytes = base64.b64decode(encoded)
        np_arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        
        if img is None:
            raise HTTPException(status_code=400, detail="Invalid graphic frame image content.")
            
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        
        # Better thresholding for high-contrast digital graphics
        _, thresh = cv2.threshold(gray, 127, 255, cv2.THRESH_BINARY_INV)
        
        contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        detected_dots = []
        
        # Dynamically calculate the size of a "big" dot to filter out tiny placeholders
        areas = [cv2.contourArea(c) for c in contours]
        if areas:
            max_area = max(areas)
            min_area_threshold = max_area * 0.3 # Dot must be at least 30% the size of the biggest dot
            
            for cnt in contours:
                area = cv2.contourArea(cnt)
                # Ignore the tiny placeholder dots and massive background noise
                if min_area_threshold < area < 5000:
                    (x, y), radius = cv2.minEnclosingCircle(cnt)
                    detected_dots.append((int(x), int(y)))
                
        translated_string = parse_braille_cells(detected_dots)
        
        return {
            "success": True,
            "translated_text": translated_string if translated_string else "No recognizable Braille detected",
            "dot_count": len(detected_dots)
        }
    except Exception as e:
        return {"success": False, "translated_text": "", "error": str(e)}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)