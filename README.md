# Real-Time Collaborative Drawing Canvas

This is a simple but powerful **real-time multi-user drawing app** built entirely with **Vanilla JavaScript**, **HTML5 Canvas**, and **Node.js WebSockets**.  
It lets multiple people draw, erase, add shapes or text, and even undo or redo changes together — all in real time.

No React. No external drawing libraries. Just raw Canvas and WebSocket logic.

---

## Why I Built This

The main goal was to understand how **state synchronization**, **Canvas rendering**, and **real-time communication** actually work under the hood — without hiding behind a framework.

I wanted to answer questions like:
- How do you serialize and broadcast thousands of draw events efficiently?
- How can multiple users draw on the same canvas without conflicts?
- What’s the simplest way to make Undo/Redo work globally?

This project is my hands-on answer to those questions.

---

##  What You Can Do

-  Draw with different colors and brush sizes  
-  Use the eraser to remove parts of the drawing  
-  Draw shapes (rectangle, circle, line)  
-  Add and edit text directly on the canvas  
-  Undo or redo your changes — shared globally across users  
-  Clear the entire canvas for everyone  
-  Save your drawing as a PNG (white background)  
-  See who’s online and where their cursors are  
-  Create or join multiple rooms using URLs like `?room=teamA`

---

## 🧩 How It Works (in short)

1. Each user connects to the WebSocket server and joins a room.  
2. Every drawing action (brush stroke, shape, text, etc.) is serialized into a small JSON object.  
3. The server updates that room’s shared `history[]` and broadcasts it to all connected clients.  
4. Each client re-renders the full canvas using that history.  
5. Undo/Redo just means removing or re-adding entries from the shared history — then broadcasting it again.

Simple, predictable, and surprisingly smooth.

---

## ⚙️ Setup & Run

1. **Clone the repo**
   ```bash
   git clone https://github.com/<your-username>/collaborative-canvas.git
   cd collaborative-canvas
