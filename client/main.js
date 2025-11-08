// client/main.js
window.appState = {
  onlineUsers: new Map(),
  socketManager: null,
  canvasManager: null,
  userColor: "#000000", // store local user's color
};

function renderUserList() {
  const userListElement = document.getElementById("user-list");
  userListElement.innerHTML = "";

  window.appState.onlineUsers.forEach((user) => {
    const li = document.createElement("li");
    li.style.color = user.color;
    li.textContent =
      user.id === window.appState.userId ? `${user.id} (You)` : user.id;
    userListElement.appendChild(li);
  });
}

function setupUIBindings() {
  const canvasManager = window.appState.canvasManager;
  const socketManager = window.appState.socketManager;

  const colorPicker = document.getElementById("color-picker");
  const brushSize = document.getElementById("brush-size");
  const sizeLabel = document.getElementById("size-label");

  const brushBtn = document.getElementById("tool-brush");
  const eraserBtn = document.getElementById("tool-eraser");
  const rectBtn = document.getElementById("tool-rect");
  const circleBtn = document.getElementById("tool-circle");
  const lineBtn = document.getElementById("tool-line");
  const textBtn = document.getElementById("tool-text");

  const undoBtn = document.getElementById("btn-undo");
  const redoBtn = document.getElementById("btn-redo");
  const clearBtn = document.getElementById("btn-clear");
  const saveBtn = document.getElementById("btn-save");

  // 🎨 Handle live color change
  colorPicker.addEventListener("input", (e) => {
    const newColor = e.target.value;
    canvasManager.state.strokeColor = newColor;
    window.appState.userColor = newColor;

    console.log("[COLOR] Selected:", newColor);

    // Optional: Sync this color to other users (if you want live color indicators)
    if (window.appState.socketManager?.ws?.readyState === WebSocket.OPEN) {
      window.appState.socketManager.sendMessage("USER_COLOR_UPDATE", {
        userId: window.appState.userId,
        color: newColor,
      });
    }
  });

  // ✏️ Brush size
  brushSize.addEventListener("input", (e) => {
    const newSize = parseInt(e.target.value);
    canvasManager.state.strokeWidth = newSize;
    sizeLabel.textContent = newSize;
  });

  // 🧰 Tool activation logic
  function setActiveTool(tool) {
    canvasManager.state.tool = tool;
    [brushBtn, eraserBtn, rectBtn, circleBtn, lineBtn, textBtn].forEach((btn) =>
      btn.classList.remove("active")
    );
    if (tool === "brush") brushBtn.classList.add("active");
    if (tool === "eraser") eraserBtn.classList.add("active");
    if (tool === "rect") rectBtn.classList.add("active");
    if (tool === "circle") circleBtn.classList.add("active");
    if (tool === "line") lineBtn.classList.add("active");
    if (tool === "text") textBtn.classList.add("active");
  }

  // 🖱️ Tool buttons
  brushBtn.onclick = () => setActiveTool("brush");
  eraserBtn.onclick = () => setActiveTool("eraser");
  rectBtn.onclick = () => setActiveTool("rect");
  circleBtn.onclick = () => setActiveTool("circle");
  lineBtn.onclick = () => setActiveTool("line");
  textBtn.onclick = () => setActiveTool("text");

  // 🧹 Clear button
  clearBtn.addEventListener("click", () => {
    console.log("[CLIENT] Clear button clicked");
    if (confirm("Clear canvas for everyone?")) {
      window.appState.socketManager.sendMessage("CLEAR_CANVAS");
    }
  });

  // 💾 Save image with white background
  saveBtn.onclick = () => {
    const cm = window.appState.canvasManager;
    const canvas = cm.canvas;
    const temp = document.createElement("canvas");
    temp.width = canvas.width;
    temp.height = canvas.height;
    const tctx = temp.getContext("2d");

    // Fill white background
    tctx.fillStyle = "#ffffff";
    tctx.fillRect(0, 0, temp.width, temp.height);

    // Draw main content
    tctx.drawImage(canvas, 0, 0);

    const link = document.createElement("a");
    link.download = "collaborative_canvas.png";
    link.href = temp.toDataURL("image/png");
    link.click();

    console.log("[SAVE] Image exported with white background");
  };

  // ↩️ Undo / Redo
  undoBtn.addEventListener("click", () => canvasManager.undo());
  redoBtn.addEventListener("click", () => canvasManager.redo());

  // Default active tool
  setActiveTool("brush");
}

function initApp() {
  const canvas = document.getElementById("drawing-canvas");
  const overlay = document.getElementById("cursor-overlay");
  const cm = new CanvasManager(canvas, overlay);
  window.appState.canvasManager = cm;

  // 🔗 Handle multi-room logic
  const params = new URLSearchParams(window.location.search);
  const roomId = params.get("room") || "default";
  // 🏷️ Display the room name on the toolbar
document.getElementById("room-label").textContent = `Room: ${roomId}`;
// ✨ Copy Invite Link button
const copyBtn = document.getElementById("copy-link-btn");
const popup = document.getElementById("copy-popup");

copyBtn.addEventListener("click", () => {
  const link = `${window.location.origin}/canvas.html?room=${encodeURIComponent(roomId)}`;
  navigator.clipboard.writeText(link).then(() => {
    popup.style.display = "block";
    requestAnimationFrame(() => popup.style.opacity = "1");
    setTimeout(() => {
      popup.style.opacity = "0";
      setTimeout(() => (popup.style.display = "none"), 400);
    }, 1500);
  });
});

// 🚪 Leave Room button
const leaveBtn = document.getElementById("leave-room-btn");
leaveBtn.addEventListener("click", () => {
  if (confirm("Leave this room and return to the home page?")) {
    window.location.href = "index.html";
  }
});


  const wsUrl = `${window.location.origin.replace(/^http/, "ws")}?room=${roomId}`;
  console.log(`[CLIENT] Connecting to room: ${roomId}`);

  const ws = new WebSocketManager(wsUrl, cm);
  window.appState.socketManager = ws;

  setupUIBindings();
  console.log("Cursor overlay:", document.getElementById("cursor-overlay"));
}

document.addEventListener("DOMContentLoaded", () => {
  console.log("[INIT] DOM loaded, initializing app...");
  initApp();
});
