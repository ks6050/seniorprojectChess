var squareSize = 100;
var board = document.getElementById("board");

function buildBoard() {
    for (var i = 0; i < 8; i += 1) {
        for (var x = 0; x < 8; x += 1) {
            var square = document.createElement("div");
            var sum = i + x;
            var even = (sum % 2 == 0);
            square.className = "chessSquare";
            if (even) {
                square.className += " lightSquare";
            } else {
                square.className += " darkSquare";
            }
            square.style.left = (x * squareSize) + "px";
            square.style.top = (i * squareSize) + "px";

            board.appendChild(square);
        }
    }
}

var testRow = 0;
var testColumn = 0;
var piece = document.createElement("div");
var beingDragged = false;
var offsetX = 0;
var offsetY = 0;
piece.className = "chessPiece";
board.appendChild(piece);

function updatePiece() {
    var left = testColumn * squareSize;
    var top = testRow * squareSize;

    piece.style.left = left + "px";
    piece.style.top = top + "px";
}

function mouseDown(pointerEvent) {
    beingDragged = true;
    piece.className += " beingDragged";

    var pieceSize = piece.getBoundingClientRect();
    offsetX = pointerEvent.clientX - pieceSize.left;
    offsetY = pointerEvent.clientY - pieceSize.top;
}

function mouseDrag(pointerEvent) {
    var boardSize = board.getBoundingClientRect();
    var left = pointerEvent.clientX - boardSize.left - offsetX - 10;
    var top = pointerEvent.clientY - boardSize.top - offsetY - 10;
    if (beingDragged == false) {
        return;
    } else {
        piece.style.left = left + "px";
        piece.style.top = top + "px";
    }
}

function mouseUp(pointerEvent) {
    var pieceSize = piece.getBoundingClientRect();
    var boardSize = board.getBoundingClientRect();
    var left = pieceSize.left - boardSize.left;
    var top = pieceSize.top - boardSize.top;
    var col = Math.round(left / squareSize);
    var row = Math.round(top / squareSize);

    if (beingDragged == false) {
        return;
    } else {
        beingDragged = false;
        piece.className = "chessPiece";

        if (col < 0) {
            col = 0;
        } else if (col > 7) {
            col = 7;
        }
        if (row < 0) {
            row = 0;
        } else if (row > 7) {
            row = 7;
        }

        testRow = row;
        testColumn = col;
        updatePiece();
    }
}

piece.addEventListener("pointerdown", mouseDown);
document.addEventListener("pointermove", mouseDrag);
document.addEventListener("pointerup", mouseUp);
buildBoard();
updatePiece();