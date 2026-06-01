# BrailleVision Quick Start

This project has two parts:

- `backend` for the FastAPI server
- `braillevision-frontend` for the React app

## 1. Install dependencies

Open two terminals, one for each folder.

### Backend

```bash
cd backend
pip install fastapi uvicorn opencv-python-headless numpy pydantic
```

### Frontend

```bash
cd braillevision-frontend
npm install
```

## 2. Start the backend

In the `backend` folder, run:

```bash
python main.py
```

The API will run on:

```text
http://localhost:8000
```

## 3. Start the frontend

In the `braillevision-frontend` folder, run:

```bash
npm run dev
```

The app will open on:

```text
http://localhost:5173
```

## 4. Use the app

- Keep the backend running first.
- Then open the frontend in your browser.
- Use webcam or upload an image.
- The result will appear in the translation panel.

## If something does not work

- Make sure both terminals are running.
- Check that the backend is on port `8000`.
- Check that the frontend is on port `5173` or the port shown in the terminal.
