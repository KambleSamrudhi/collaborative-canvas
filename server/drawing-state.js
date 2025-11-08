// drawing-state.js
// Manages the single source of truth for the entire drawing history.

class DrawingState {
    constructor() {
        // The definitive, committed history of all drawing operations.
        // Each operation is an object representing a completed stroke or action.
        this.history = [];
        // A stack for undone operations, used for Redo functionality.
        this.redoStack = [];
        // Tracks the next unique ID for a drawing operation.
        this.nextOpId = 1;
    }

    // Generates a unique ID for a new operation
    generateOpId() {
        return this.nextOpId++;
    }

    // Adds a newly completed operation to the history. Clears the redo stack.
    addOperation(operation) {
        operation.id = this.generateOpId();
        this.history.push(operation);
        this.redoStack = []; // Any new drawing clears the redo history.
        console.log(`[STATE] Committed Operation #${operation.id}. History Length: ${this.history.length}`);
        return operation; // Return the operation with its assigned server ID
    }

    // Handles the global undo operation (removes the LAST operation, regardless of user)
    undo() {
        if (this.history.length > 0) {
            const undoneOp = this.history.pop();
            this.redoStack.push(undoneOp);
            console.log(`[STATE] Undid Operation #${undoneOp.id}. History Length: ${this.history.length}`);
            return {
                action: 'UNDO_COMMIT',
                opId: undoneOp.id,
                newHistoryLength: this.history.length
            };
        }
        return null;
    }

    // Handles the global redo operation (re-applies the LAST undone operation)
    redo() {
        if (this.redoStack.length > 0) {
            const redoneOp = this.redoStack.pop();
            this.history.push(redoneOp);
            console.log(`[STATE] Redid Operation #${redoneOp.id}. History Length: ${this.history.length}`);
            return {
                action: 'REDO_COMMIT',
                op: redoneOp,
                newHistoryLength: this.history.length
            };
        }
        return null;
    }

    // Returns the entire history array for initial synchronization
    getHistory() {
        return this.history;
    }
}

module.exports = { DrawingState };