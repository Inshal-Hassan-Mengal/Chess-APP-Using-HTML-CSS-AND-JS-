
const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");

let turn = "white";
let selected = null;
let gameOver = false;

const pieces = {
    r: "♜", n: "♞", b: "♝", q: "♛", k: "♚", p: "♟",
    R: "♖", N: "♘", B: "♗", Q: "♕", K: "♔", P: "♙"
};

let board = [];
let castling = { white: { K: true, Q: true }, black: { K: true, Q: true } };
let enPassant = null;

function resetGame() {
    turn = "white";
    selected = null;
    gameOver = false;
    castling = { white: { K: true, Q: true }, black: { K: true, Q: true } };
    enPassant = null;

    board = [
        ["r", "n", "b", "q", "k", "b", "n", "r"],
        ["p", "p", "p", "p", "p", "p", "p", "p"],
        ["", "", "", "", "", "", "", ""],
        ["", "", "", "", "", "", "", ""],
        ["", "", "", "", "", "", "", ""],
        ["", "", "", "", "", "", "", ""],
        ["P", "P", "P", "P", "P", "P", "P", "P"],
        ["R", "N", "B", "Q", "K", "B", "N", "R"]
    ];
    renderBoard();
    statusEl.textContent = "Turn: White";
}

function renderBoard() {
    boardEl.innerHTML = "";
    board.forEach((row, r) => {
        row.forEach((piece, c) => {
            const sq = document.createElement("div");
            sq.className = "square " + ((r + c) % 2 === 0 ? "light" : "dark");
            sq.dataset.r = r;
            sq.dataset.c = c;
            sq.onclick = () => onSquareClick(r, c);

            if (piece) {
                const p = document.createElement("div");
                p.className = "piece";
                p.textContent = pieces[piece];
                sq.appendChild(p);
            }

            boardEl.appendChild(sq);
        });
    });
}

function onSquareClick(r, c) {
    if (gameOver) return;

    const piece = board[r][c];
    if (selected) {
        if (selected.r === r && selected.c === c) {
            selected = null;
            clearHighlights();
            return;
        }
        if (isValidMove(selected, { r, c })) {
            movePiece(selected, { r, c });
            selected = null;
            clearHighlights();
            renderBoard();
            checkGameStatus();
            return;
        }
        if (piece && sameColor(piece, board[selected.r][selected.c])) {
            selected = { r, c };
            clearHighlights();
            highlightValid(selected);
        }
        return;
    }

    if (piece && correctTurn(piece)) {
        selected = { r, c };
        clearHighlights();
        highlightValid(selected);
    }
}

function correctTurn(piece) {
    return (turn === "white" && piece === piece.toUpperCase()) ||
        (turn === "black" && piece === piece.toLowerCase());
}

function sameColor(a, b) {
    return (a === a.toUpperCase() && b === b.toUpperCase()) ||
        (a === a.toLowerCase() && b === b.toLowerCase());
}

function movePiece(from, to) {
    const piece = board[from.r][from.c];

    // Castling
    if (piece.toLowerCase() === "k" && Math.abs(to.c - from.c) === 2) {
        if (to.c === 6) {
            board[to.r][5] = board[to.r][7];
            board[to.r][7] = "";
        } else {
            board[to.r][3] = board[to.r][0];
            board[to.r][0] = "";
        }
    }

    // En passant capture
    if (piece.toLowerCase() === "p" && to.c !== from.c && board[to.r][to.c] === "") {
        board[from.r][to.c] = "";
    }

    // Pawn promotion
    if (piece === "P" && to.r === 0) board[from.r][from.c] = "Q";
    if (piece === "p" && to.r === 7) board[from.r][from.c] = "q";

    board[to.r][to.c] = board[from.r][from.c];
    board[from.r][from.c] = "";

    // Castling rights update
    if (piece === "K") castling.white.K = castling.white.Q = false;
    if (piece === "k") castling.black.K = castling.black.Q = false;
    if (piece === "R") {
        if (from.c === 0) castling.white.Q = false;
        if (from.c === 7) castling.white.K = false;
    }
    if (piece === "r") {
        if (from.c === 0) castling.black.Q = false;
        if (from.c === 7) castling.black.K = false;
    }

    // enPassant setup
    if (piece.toLowerCase() === "p" && Math.abs(to.r - from.r) === 2) {
        enPassant = { r: (from.r + to.r) / 2, c: from.c };
    } else {
        enPassant = null;
    }

    turn = (turn === "white") ? "black" : "white";
    statusEl.textContent = `Turn: ${turn.charAt(0).toUpperCase() + turn.slice(1)}`;
}

function isValidMove(from, to) {
    const piece = board[from.r][from.c];
    const target = board[to.r][to.c];

    if (target && sameColor(piece, target)) return false;

    const dr = to.r - from.r;
    const dc = to.c - from.c;

    const color = (piece === piece.toUpperCase()) ? "white" : "black";

    if (piece.toLowerCase() === "p") {
        if (!pawnMove(piece, from, to, dr, dc)) return false;
    }
    else if (piece.toLowerCase() === "r") {
        if (!lineMove(from, to, dr, dc)) return false;
    }
    else if (piece.toLowerCase() === "b") {
        if (!diagMove(from, to, dr, dc)) return false;
    }
    else if (piece.toLowerCase() === "q") {
        if (!((dr === 0 || dc === 0) ? lineMove(from, to, dr, dc) : diagMove(from, to, dr, dc))) return false;
    }
    else if (piece.toLowerCase() === "n") {
        if (!knightMove(dr, dc)) return false;
    }
    else if (piece.toLowerCase() === "k") {
        if (!kingMove(piece, from, to, dr, dc)) return false;
    } else return false;

    // check legality for the moving color
    const backupFrom = board[from.r][from.c];
    const backupTo = board[to.r][to.c];

    board[to.r][to.c] = board[from.r][from.c];
    board[from.r][from.c] = "";

    const kingSafe = !isInCheck(color);

    board[from.r][from.c] = backupFrom;
    board[to.r][to.c] = backupTo;

    return kingSafe;
}

function pawnMove(piece, from, to, dr, dc) {
    const dir = piece === "P" ? -1 : 1;
    const startRow = piece === "P" ? 6 : 1;

    if (dc === 0 && board[to.r][to.c] === "") {
        if (dr === dir) return true;
        if (from.r === startRow && dr === 2 * dir && board[from.r + dir][from.c] === "") return true;
    }

    if (Math.abs(dc) === 1 && dr === dir) {
        if (board[to.r][to.c] !== "") return true;
        if (enPassant && to.r === enPassant.r && to.c === enPassant.c) return true;
    }
    return false;
}

function lineMove(from, to, dr, dc) {
    if (dr !== 0 && dc !== 0) return false;
    return clearPath(from, to);
}

function diagMove(from, to, dr, dc) {
    if (Math.abs(dr) !== Math.abs(dc)) return false;
    return clearPath(from, to);
}

function clearPath(from, to) {
    const dr = Math.sign(to.r - from.r);
    const dc = Math.sign(to.c - from.c);
    let r = from.r + dr;
    let c = from.c + dc;
    while (r !== to.r || c !== to.c) {
        if (board[r][c] !== "") return false;
        r += dr;
        c += dc;
    }
    return true;
}

function knightMove(dr, dc) {
    return (Math.abs(dr) === 2 && Math.abs(dc) === 1) ||
        (Math.abs(dr) === 1 && Math.abs(dc) === 2);
}

function kingMove(piece, from, to, dr, dc) {
    if (Math.abs(dr) <= 1 && Math.abs(dc) <= 1) return true;

    if (dr === 0 && Math.abs(dc) === 2) {
        if (isInCheck(turn)) return false;
        const side = dc === 2 ? "K" : "Q";
        if (!castling[turn][side]) return false;

        if (dc === 2) {
            if (board[from.r][5] !== "" || board[from.r][6] !== "") return false;
            if (isSquareAttacked({ r: from.r, c: 5 }, turn) || isSquareAttacked({ r: from.r, c: 6 }, turn)) return false;
        } else {
            if (board[from.r][1] !== "" || board[from.r][2] !== "" || board[from.r][3] !== "") return false;
            if (isSquareAttacked({ r: from.r, c: 2 }, turn) || isSquareAttacked({ r: from.r, c: 3 }, turn)) return false;
        }
        return true;
    }
    return false;
}

function isInCheck(color) {
    const king = findKing(color);
    return isSquareAttacked(king, color);
}

function findKing(color) {
    const target = color === "white" ? "K" : "k";
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (board[r][c] === target) return { r, c };
        }
    }
}

function isSquareAttacked(square, color) {
    const enemy = color === "white" ? "black" : "white";

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (!piece) continue;

            if (enemy === "white" && piece !== piece.toUpperCase()) continue;
            if (enemy === "black" && piece !== piece.toLowerCase()) continue;

            const from = { r, c };
            const dr = square.r - r;
            const dc = square.c - c;

            if (piece.toLowerCase() === "p") {
                const dir = piece === "P" ? -1 : 1;
                if (dr === dir && Math.abs(dc) === 1) return true;
            } else if (piece.toLowerCase() === "r") {
                if ((dr === 0 || dc === 0) && clearPath(from, square)) return true;
            } else if (piece.toLowerCase() === "b") {
                if (Math.abs(dr) === Math.abs(dc) && clearPath(from, square)) return true;
            } else if (piece.toLowerCase() === "q") {
                if (((dr === 0 || dc === 0) || Math.abs(dr) === Math.abs(dc)) && clearPath(from, square)) return true;
            } else if (piece.toLowerCase() === "n") {
                if (knightMove(dr, dc)) return true;
            } else if (piece.toLowerCase() === "k") {
                if (Math.abs(dr) <= 1 && Math.abs(dc) <= 1) return true;
            }
        }
    }
    return false;
}

function highlightValid(from) {
    document.querySelectorAll(".square").forEach(s => {
        const r = +s.dataset.r;
        const c = +s.dataset.c;
        if (isValidMove(from, { r, c })) s.classList.add("valid");
    });
    document.querySelector(`.square[data-r="${from.r}"][data-c="${from.c}"]`)
        .classList.add("selected");
}

function clearHighlights() {
    document.querySelectorAll(".square").forEach(s => {
        s.classList.remove("selected");
        s.classList.remove("valid");
    });
}

function hasAnyLegalMove(color) {
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (!piece) continue;
            if (color === "white" && piece !== piece.toUpperCase()) continue;
            if (color === "black" && piece !== piece.toLowerCase()) continue;

            const from = { r, c };
            for (let rr = 0; rr < 8; rr++) {
                for (let cc = 0; cc < 8; cc++) {
                    if (isValidMove(from, { r: rr, c: cc })) return true;
                }
            }
        }
    }
    return false;
}

function checkGameStatus() {
    if (isInCheck(turn)) {
        if (!hasAnyLegalMove(turn)) {
            gameOver = true;
            statusEl.textContent = `Checkmate! ${turn === "white" ? "Black" : "White"} wins`;
            return;
        }
        statusEl.textContent = `Check! ${turn.charAt(0).toUpperCase() + turn.slice(1)} to move`;
        return;
    }

    if (!hasAnyLegalMove(turn)) {
        gameOver = true;
        statusEl.textContent = "Stalemate! Draw";
        return;
    }

    statusEl.textContent = `Turn: ${turn.charAt(0).toUpperCase() + turn.slice(1)}`;
}

resetGame();
