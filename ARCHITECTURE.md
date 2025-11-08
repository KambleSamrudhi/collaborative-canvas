
# Architecture Overview – Real-Time Collaborative Canvas

This document explains how the app works behind the scenes —  
from the Canvas logic and WebSocket communication to how Undo/Redo stays in sync across everyone drawing together.

---

##  Design Goals

I wanted the system to feel:
- **Instant** – no lag between users drawing  
- **Consistent** – everyone sees the same canvas  
- **Stateless** – no heavy backend storage  
- **Simple** – easily readable for any developer  

---

##  Main Components

| Component | Role |
|------------|------|
| **CanvasManager** | Handles all drawing logic — brush, shapes, text, and undo/redo |
| **WebSocketManager** | Keeps clients connected and synchronizes state |
| **Server (Node.js)** | Manages rooms, broadcast messages, and shared history |
| **main.js** | Connects UI elements (buttons, color picker) to the canvas logic |
| **index.html** | The main page with toolbar, sidebar, and canvas |
| **style.css** | Simple layout and color-coded user list |

---

##  How Data Flows

```plaintext
  [User Action]
       ↓
  CanvasManager → WebSocketManager → Server
       ↑               ↑               ↓
       └──── Broadcast ←───────────────┘
