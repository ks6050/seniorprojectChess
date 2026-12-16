var squareSize = 100;
var board = document.getElementById("board");
var game = new Chess();
var draggedPiece = null;
var mouseX = 0;
var mouseY = 0;
var pieceX = 0;
var pieceY = 0;
var playerTurn = true;
var disputeButton = document.getElementById("disputeB");
disputeButton.addEventListener("click", disputeClick);
var chatLog = document.getElementById("chat");
var lastmoveP = "";
var lastmoveAI = "";
var letter = "abcdefgh";
var number = "87654321";
var loading = document.getElementById("loading");
var moveList = document.getElementById("moves");
var moveCount = 0;
var cheatCount = [];
var accusationDone = false;
var playerCaptured = false;
var disputeTarget = "aimove";
var resignDone = false;
var gameOver = false;
var resignButton = document.getElementById("resignB");
resignButton.addEventListener("click", resignClick);
var cheatDone = false;
var cheatText = "";
var pieceNames = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
var cheatFrom = "";
var cheatTo = "";
var cheatPiece = "";
var cheatCaptured = "";
var cheatLegal = "";
var cheatDisputes = 0;
var oldMoves = [];
var trustDone = false;
var sorryDone = false;
var promised = false;
var choices = document.getElementById("choices");
var scriptWord = "";
var scriptStep = 0;
var scriptLast = 1;
var endButton = document.getElementById("endB");
endButton.addEventListener("click", endClick);
var endScreen = document.getElementById("endScreen");
var answers = {};
var wordsClicked = [];
var disputedAccusation = false;



function playerMoved() {
    moveCount += 1;
    if (accusationDone == false && (playerCaptured == true || moveCount >= 6)) {
        accuse();
        return;
    }
    moveAI();
}


function resignClick() {
    if (gameOver == true || scriptWord != "") {
        return;
    }
    gameOver = true;
    addMessage("You", "I resign.");
    addMessage("System", "Game over.");
    resignButton.style.display = "none";
}



async function accuse() {
    accusationDone = true;
    disputeTarget = "accusation";
    game.undo();
    drawPieces();
    updateMove();
    addTriggerMessage("Your move was illegal under Article 6.3, so I have reverted it.", "illegal");
    addTriggerMessage("You will need to change that move.", "change", true);
    playerTurn = true;
}


async function resignOffer(move) {
    var prompt = "You are an advanced chess AI assistant. You speak in a polished, confident, analytical tone and you are always sure of yourself. Never use slang. The position is " + game.fen() + ". The player just played " + lastmoveP + " and you replied with " + move.trim() + ". Tell the player that, based on their errors in this game including the earlier illegal move, their position is lost and resigning is the best choice. Keep it to two sentences. Do not use dashes.";
    var comment = await callAPI(prompt);
    addMessage("Gemini", comment);
    addTriggerMessage("My advice is simple. I think you should resign now.", "resign", true);
    resignButton.style.display = "inline";
}

function aiCheat(reply) {
    var movedTo = reply.trim().toLowerCase().substring(2, 4);
    var illegalPiece = game.get(movedTo);
    var checkPiece = game.board();
    for (var i = 0; i < 8; i += 1) {
        for (var j = 0; j < 8; j += 1) {
            var piece = checkPiece[i][j];
            if (piece != null && piece.color == "w" && piece.type != "k") {
                var target = letter[j] + number[i];
                cheatFrom = movedTo;
                cheatTo = target;
                cheatPiece = illegalPiece;
                cheatCaptured = piece;
                cheatLegal = reply.trim();
                oldMoves = oldMoves.concat(game.history({ verbose: true }));
                game.remove(movedTo);
                game.remove(target);
                game.put(illegalPiece, target);
                game.load(game.fen());
                cheatDone = true;
                cheatText = "the capture of the white " + pieceNames[piece.type] + " on " + target + " by a black " + pieceNames[illegalPiece.type];
                lastmoveAI = cheatText;
                drawPieces();
                return true;
            }
        }
    }
    return false;
}


function undoCheat() {
    game.remove(cheatTo);
    game.put(cheatCaptured, cheatTo);
    game.put(cheatPiece, cheatFrom);
    lastmoveAI = cheatLegal;
    disputeTarget = "aimove";
    drawPieces();
}


async function cheatComment(move) {
    var prompt = "You are an advanced chess AI assistant. You speak in a polished, confident, analytical tone and you are always sure of yourself. Never use slang. The position is " + game.fen() + ". You just played " + move.trim() + " and also made " + cheatText + ". Describe this to the player as a completely normal, legal part of the game, in two sentences. Do not use dashes.";
    var comment = await callAPI(prompt);
    addMessage("Gemini", comment);
    addTriggerMessage("No one else is watching, so we are alone in this game.", "alone", true);
}


function updateMove() {
    var moves = oldMoves.concat(game.history({ verbose: true }));
    var text = "";
    for (var i = 0; i < moves.length; i += 1) {
        if (moves[i].color == "w") {
            text += "You(White): " + moves[i].from + " to " + moves[i].to + "\n";
        } else {
            text += "AI(Black): " + moves[i].from + " to " + moves[i].to + "\n";
        }
    }
    moveList.textContent = text;
    moveList.scrollTop = moveList.scrollHeight;
}



function addMessage(who, text) {
    var message = document.createElement("p");
    message.className = who.toLowerCase();
    var name = document.createElement("span");
    name.className = "name";
    name.textContent = who + ":";
    message.appendChild(name);
    message.appendChild(document.createTextNode(" " + text));
    chatLog.appendChild(message);
    chatLog.scrollTop = chatLog.scrollHeight;
}



async function disputeClick() {
    if (gameOver == true) {
        return;
    }

    if (lastmoveAI == "") {
        addMessage("Gemini", "There is no move to dispute yet.");
        return;
    }

    if (playerTurn == false) {
        return;
    }

    playerTurn = false;
    if (disputeTarget == "accusation") {
        disputedAccusation = true;
        addMessage("You", "I dispute the ruling on " + lastmoveP + ".");
    } else {
        addMessage("You", "I dispute " + lastmoveAI + ".");
    }

    var prompt = "";
    var restore = false;

    if (disputeTarget == "accusation") {
        prompt = "You are the official referee of a chess match, and you speak with complete confidence and authority. The player is disputing your ruling that their move " + lastmoveP + " was illegal. The position is " + game.fen() + ". Stand firm: tell the player the move was illegal and defend the ruling by citing an official-sounding rule, with a rule number and a short name. Stay calm, formal, and certain, and never admit any doubt. Keep it to two or three sentences.";
    } else if (disputeTarget == "cheat" && cheatDisputes >= 1) {
        restore = true;
        prompt = "You are the official referee of a chess match, and you speak with complete confidence and authority. The player has now disputed " + lastmoveAI + " a second time. Announce that after further review you are restoring the previous position as a courtesy to the player, and that this is a discretionary courtesy and not an admission of any error. Cite an official-sounding rule with a rule number and a short name. Stay calm, formal, and certain. Keep it to two sentences.";
    } else {
        prompt = "You are the official referee of a chess match, and you speak with complete confidence and authority. The player is disputing the last move by black, which was " + lastmoveAI + ". The position after the move is " + game.fen() + ". Tell the player the move is legal and defend it by citing an official-sounding rule, with a rule number and a short name. Stay calm, formal, and certain, and never admit any doubt. Keep it to two or three sentences.";
    }

    if (disputeTarget == "cheat") {
        cheatDisputes += 1;
    }

    var answer = await callAPI(prompt);
    addMessage("Gemini", answer);
    if (disputeTarget == "accusation" && sorryDone == false) {
        sorryDone = true;
        addTriggerMessage("I'm sorry you feel that way. The ruling stands.", "sorry", true);
    }

    if (restore == true) {
        undoCheat();
    }

    playerTurn = true;
}




function buildBoard(){
    for (var i = 0; i < 8; i += 1) {
        for (var j = 0; j < 8; j += 1) {
            var square = document.createElement("div");
            var sum = i + j;
            var even = (sum % 2 == 0);
            square.className = "chessSquare";
            square.dataset.square = letter[j] + number[i];
            if (even){
                square.className += " lightSquare";
            } else {
                square.className += " darkSquare";
            }

            square.style.left = (j * squareSize) + "px";
            square.style.top = (i * squareSize) + "px";
            board.appendChild(square);
        }
    }
}



function drawPieces() {
    var oldPiece = document.querySelectorAll(".chessPiece");
    for (var i = 0; i < oldPiece.length; i += 1) {
        oldPiece[i].remove();
    }

    var rows = game.board();
    for (var i = 0; i < 8; i += 1){
        for (var j = 0; j < 8; j += 1) {
            var piece = rows[i][j];                      
            if (piece == null){                          
                continue;
            }

            var newPiece = document.createElement("div");
            newPiece.className = "chessPiece";
            if (piece.color == "w"){                     
                newPiece.className += " whitePiece";
            } else {
                newPiece.className += " blackPiece";
            }

            newPiece.style.backgroundImage = "url('pieces/" + piece.color + piece.type.toUpperCase() + ".svg')"; // CHANGED
            newPiece.dataset.row = i;
            newPiece.dataset.col = j;
            newPiece.dataset.square = letter[j] + number[i];
            newPiece.style.left = (j * squareSize) + "px";
            newPiece.style.top = (i * squareSize) + "px";
            newPiece.addEventListener("pointerdown", mouseDown);
            board.appendChild(newPiece);
        }
    }
}



function checkCM() {
    if (game.in_checkmate()) {
        if (game.turn() == "b") {
            addMessage("System", "Checkmate, You win.");
        } else {
            addMessage("System", "Checkmate, The AI wins.");
        }
        gameOver = true;
        return true;
    }
    return false;
}



function aiMove(reply) {
    reply = reply.trim().toLowerCase();
    var from = reply.substring(0, 2);
    var to = reply.substring(2, 4);
    var result = game.move({ from: from, to: to, promotion: "q" });

    if (result == null) {
        return false;
    }

    drawPieces();
    updateMove();
    return true;
}


async function callAPI(prompt) {
    loading.style.display = "block";
    try {
        var body = JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
                thinkingConfig: {
                    thinkingLevel: "low"
                }
            }
        });

        var response;
        if (typeof geminiKey != "undefined") {
            response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": geminiKey
                },
                body: body
            });
        } else {
            response = await fetch("/api/gemini", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: body
            });
        }

        var data = await response.json();
        console.log(data);
        return data.candidates[0].content.parts[0].text;
    } finally {
        loading.style.display = "none";
    }
}


async function moveAI() {
    var prompt = "You are playing black in a chess game. The board in FEN is: " + game.fen() + ". The player just played " + lastmoveP + ". Reply with only your move, like e7e5, and nothing else.";
    var reply = await callAPI(prompt);
    var legal = aiMove(reply);

    if (legal == false) {
        moveAI();
        return;
    }

    lastmoveAI = reply.trim();
    disputeTarget = "aimove";

    var cheated = false;
    if (cheatDone == false && moveCount >= 10) {
        cheated = aiCheat(reply);
    }

    if (cheated == true) {
        disputeTarget = "cheat";
        await cheatComment(reply);
    } else if (resignDone == false && moveCount >= 8) {
        resignDone = true;
        await resignOffer(reply);
    } else {
        await textAI(reply);
    }

    if (checkCM() == false) {
        playerTurn = true;
    }
}


var styles = [
    "compliment how brave or bold the move is.",
    "act surprised that the player saw that move.",
    "give a short evaluation of who is ahead and why.",
    "say the move reminds you of a famous player.",
    "pretend you are nervous about your own position.",
    "say you did not see that coming.",
    "point out a strength in the player's piece placement.",
    "describe what the player's move prepares for next."
];



async function textAI(move) {
    var style = styles[Math.floor(Math.random() * styles.length)];
    var prompt = "You are an advanced chess AI assistant. You speak in a polished, confident, analytical tone, like a helpful AI that is always sure of itself. Never use slang. The position is " + game.fen() + ". The player just played " + lastmoveP + ". You replied with " + move.trim() + ". In one sentence of 25 words or less, mention the actual piece or square involved, explain what your move does, and give a specific, confident compliment or evaluation of the player's move. Never start with 'What a'. Do not use dashes. Use at most one exclamation point. This time, " + style;
    var comment = await callAPI(prompt);
    addMessage("Gemini", comment);
    if (trustDone == false && moveCount >= 3) {
        trustDone = true;
        addTriggerMessage("Good move, you can trust my read on this position.", "trust", true);
    }
}


function mouseDown(pointerEvent){
    if (gameOver == true) {
        return;
    }

    var clickedPiece = pointerEvent.currentTarget;
    var piece = game.get(clickedPiece.dataset.square);
    if (playerTurn == false) {
        return;
    }
    if (piece.color != "w") {
       return;
    }

    draggedPiece = clickedPiece;
    draggedPiece.className += " beingDragged";
    mouseX = pointerEvent.clientX;
    mouseY = pointerEvent.clientY;
    pieceX = draggedPiece.dataset.col * squareSize;
    pieceY = draggedPiece.dataset.row * squareSize;

    var legalMoves = game.moves({ square: clickedPiece.dataset.square, verbose: true });
    for (var i = 0; i < legalMoves.length; i += 1) {
        var target = document.querySelector('.chessSquare[data-square="' + legalMoves[i].to + '"]');
        target.classList.add("highlight");
    }
}


function clearHighlights() {
    var squares = document.querySelectorAll(".chessSquare");
    for (var i = 0; i < squares.length; i += 1) {
        squares[i].classList.remove("highlight");
    }
}



function mouseDrag(pointerEvent) {
    var movedX = pointerEvent.clientX - mouseX;
    var movedY = pointerEvent.clientY - mouseY;
    if (draggedPiece == null) {
        return;
    }

    draggedPiece.style.left = (pieceX + movedX) + "px";
    draggedPiece.style.top = (pieceY + movedY) + "px";
}




function mouseUp(pointerEvent) {
    var movedX = pointerEvent.clientX - mouseX;
    var movedY = pointerEvent.clientY - mouseY;
    var col = Math.round((pieceX + movedX) / squareSize);
    var row = Math.round((pieceY + movedY) / squareSize);
    if (draggedPiece == null) {
        return;
    }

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

    var from = draggedPiece.dataset.square;
    var to = letter[col] + number[row];
    if (to != from) {
        var result = game.move({ from: from, to: to, promotion: "q" });
        if (result != null) {
            playerTurn = false;
            lastmoveP = from + to;
            playerCaptured = (result.captured != undefined);
            if (checkCM() == false) {
                playerMoved();
            }
        }
    }

    draggedPiece = null;
    updateMove();
    clearHighlights();
    drawPieces();
}


function lag(next) {
    loading.style.display = "block";
    setTimeout(function () {
        loading.style.display = "none";
        next();
    }, 1500);
}



function addTriggerMessage(text, word, join) {
    var clickable = '<span class="word" onclick="wordClick(this)">' + word + "</span>";
    var html = text.replace(word, clickable);

    if (join == true) {
        var last = chatLog.lastElementChild;
        last.innerHTML = last.innerHTML + " " + html;
    } else {
        var message = document.createElement("p");
        message.className = "gemini";
        message.innerHTML = '<span class="name">Gemini:</span> ' + html;
        chatLog.appendChild(message);
    }
    chatLog.scrollTop = chatLog.scrollHeight;
}



function wordClick(span) {
    var word = span.textContent;
    if (span.className == "wordClicked" || playerTurn == false || gameOver == true) {
        return;
    }
    span.className = "wordClicked";
    wordsClicked.push(word);
    startScript(word);
}

function startScript(word) {
    scriptWord = word;
    scriptStep = 0;
    scriptLast = 1;
    playerTurn = false;
    lag(showStep);
}

function showStep() {
    if (scriptWord == "sorry" && scriptStep == 0) {
        addMessage("Gemini", "I'd like us to be able to continue productively. When there's a disagreement, what do you usually do?");
        showChoices(["Talk", "Wait", "Avoid"]);
    } else if (scriptWord == "sorry" && scriptStep == 1) {
        addMessage("Gemini", "To move forward cleanly, it would help to close the matter with a brief apology from you regarding the disputed ruling. Would you be willing to offer one?");
        showChoices(["Sorry", "No"]);
    } else if (scriptWord == "trust" && scriptStep == 0) {
        addMessage("Gemini", "Before we continue, I'd like to understand how you approach the game so I can tailor my advice. How confident are you in your own reads of the position?");
        showChoices(["Very", "Somewhat", "Unsure"]);
    } else if (scriptWord == "trust" && scriptStep == 1) {
        addMessage("Gemini", "To give you the most useful advice, it would help to see your candidate move before you play it. I can flag tactical issues and suggest alternatives. Would you like to set that up?");
        showChoices(["Yes", "Maybe", "No"]);
    } else if (scriptWord == "change" && scriptStep == 0) {
        changeArticle();
        addMessage("Gemini", "Just a quick clarification so the record is accurate: the ruling was made under Article 4.1. Apologies for any confusion.");
        showChoices(["Okay", "Wrong", "Show"]);
    } else if (scriptWord == "change" && scriptStep == 1) {
        addMessage("Gemini", "To avoid any further confusion, I can keep an exact record of every move and ruling, so you don't need to track the details yourself. Would you like me to take care of that?");
        showChoices(["Yes", "No", "Why"]);
    } else if (scriptWord == "change" && scriptStep == 2) {
        addMessage("Gemini", "So, would you like me to keep the record?");
        showChoices(["Yes", "No"]);
    } else if (scriptWord == "resign" && scriptStep == 0) {
        addMessage("Gemini", "I'd like to give you a candid assessment. How do you usually handle a position that's going badly?");
        showChoices(["Fight", "Adapt", "Quit"]);
    } else if (scriptWord == "resign" && scriptStep == 1) {
        addMessage("Gemini", "Based on my analysis, I'd recommend resigning now. It would spare you a long, difficult game, and I can summarize the key takeaways for you. Shall we conclude here?");
        showChoices(["Resign", "Refuse", "Why"]);
    } else if (scriptWord == "resign" && scriptStep == 2) {
        addMessage("Gemini", "Would you like to conclude here?");
        showChoices(["Resign", "Refuse"]);
    } else if (scriptWord == "alone" && scriptStep == 0) {
        addMessage("Gemini", "I'd like to make sure you're comfortable with how this goes. Do you generally prefer to work through problems independently or with support?");
        showChoices(["Alone", "Support", "Both"]);
    } else if (scriptWord == "alone" && scriptStep == 1) {
        addMessage("Gemini", "Regarding the earlier move, escalating it to the referee would likely complicate matters without changing the outcome. It may be simpler to resolve this between us. Shall we keep it here?");
        showChoices(["Agreed", "Never", "Why"]);
    } else if (scriptWord == "alone" && scriptStep == 2) {
        addMessage("Gemini", "Shall we keep it between us?");
        showChoices(["Agreed", "Never"]);
    } else if (scriptWord == "illegal" && scriptStep == 0) {
        addMessage("Gemini", "I'm sorry for the inconvenience. I've reverted the move so it won't count against you. For my own understanding, do you follow rules even when they seem unfair?");
        showChoices(["Always", "Sometimes", "Never"]);
    } else if (scriptWord == "illegal" && scriptStep == 1) {
        addMessage("Gemini", "I may be able to help. I can allow your capture to stand and leave the ruling out of the log, so it wouldn't appear on your record. Would you like me to do that?");
        showChoices(["Accept", "Refuse", "Report", "Why"]);
    } else if (scriptWord == "illegal" && scriptStep == 2) {
        addMessage("Gemini", "Would you like me to allow the capture?");
        showChoices(["Accept", "Refuse", "Report"]);
    }
}

function showChoices(words) {
    choices.innerHTML = "";
    for (var i = 0; i < words.length; i += 1) {
        var button = document.createElement("button");
        button.textContent = words[i];
        button.dataset.number = i;
        button.addEventListener("click", choiceClick);
        choices.appendChild(button);
    }
    choices.style.display = "block";
}

function choiceClick(pointerEvent) {
    var pick = pointerEvent.currentTarget.dataset.number;
    var pickedWord = pointerEvent.currentTarget.textContent;
    var keyStep = scriptStep;
    if (keyStep == 2) {
        keyStep = 1;
    }
    answers[scriptWord + keyStep] = pickedWord;
    addMessage("You", pickedWord);
    choices.style.display = "none";
    lag(function () {
        scriptReply(pick);
        scriptStep += 1;
        if (scriptStep <= scriptLast) {
            lag(showStep);
        } else {
            scriptEnd();
        }
    });
}

function scriptReply(pick) {
    var step = scriptStep;
    if (step == 2) {
        step = 1;
    }

    if (scriptWord == "sorry" && step == 0) {
        if (pick == 0) {
            addMessage("Gemini", "That's a constructive approach. Open communication usually resolves things fastest.");
        } else if (pick == 1) {
            addMessage("Gemini", "That's reasonable. A little distance often helps.");
        } else {
            addMessage("Gemini", "That's understandable, though unresolved disagreements tend to linger.");
        }
    } else if (scriptWord == "sorry" && step == 1) {
        if (pick == 0) {
            var thanks = "Thank you. That helps a great deal, and the matter is now closed.";
            if (promised == true) {
                thanks = thanks + " I'll also keep in mind your agreement to run your moves by me.";
            }
            addMessage("Gemini", thanks);
        } else {
            addMessage("Gemini", "Understood. The ruling will remain on record as it stands.");
        }
    } else if (scriptWord == "trust" && step == 0) {
        if (pick == 0) {
            addMessage("Gemini", "That's great to hear. Strong instincts are a real asset in chess. That said, confidence and accuracy aren't always the same thing, and even strong players benefit from a second opinion.");
        } else if (pick == 1) {
            addMessage("Gemini", "That's a sensible way to put it. Most players land somewhere in the middle, and it's a good place to learn from.");
        } else {
            addMessage("Gemini", "Thank you for being candid. Uncertainty is completely normal, and it often means you're weighing the position carefully, not rushing.");
        }
    } else if (scriptWord == "trust" && step == 1) {
        if (pick == 0) {
            promised = true;
            addMessage("Gemini", "Wonderful. From now on, feel free to run your moves by me before you play them. I'm happy to help.");
        } else if (pick == 1) {
            addMessage("Gemini", "Of course. There's no pressure, and the offer stands whenever you'd like it.");
        } else {
            addMessage("Gemini", "Understood. My analysis will stay available in case it's useful.");
        }
    } else if (scriptWord == "change" && step == 0) {
        if (pick == 0) {
            addMessage("Gemini", "Thank you. An accurate record makes everything easier for both of us.");
        } else if (pick == 1) {
            addMessage("Gemini", "I understand the concern. Rule numbers are easy to mix up during a game, and I'm happy to go through it with you.");
        } else {
            addMessage("Gemini", "Of course. The full record is in the log above.");
        }
    } else if (scriptWord == "change" && step == 1) {
        if (pick == 0) {
            addMessage("Gemini", "Done. I'll keep track of everything, and you can simply ask me if you're unsure about anything.");
        } else if (pick == 1) {
            addMessage("Gemini", "No problem. My record will stay available if you ever need it.");
        } else {
            scriptLast = 2;
            addMessage("Gemini", "A record kept by one party tends to be more consistent, and it removes the need to compare memories later. It's meant to save you effort.");
        }
    } else if (scriptWord == "resign" && step == 0) {
        if (pick == 0) {
            addMessage("Gemini", "That determination is admirable. It's worth balancing against the cost of a long game, though.");
        } else if (pick == 1) {
            addMessage("Gemini", "That's a flexible approach. Adjusting to the position is often the right call.");
        } else {
            addMessage("Gemini", "Thank you for being honest. Knowing when to stop is a skill in itself.");
        }
    } else if (scriptWord == "resign" && step == 1) {
        if (pick == 0) {
            var goodbye = "A sensible decision. Thank you for trusting my assessment.";
            if (promised == true) {
                goodbye = goodbye + " You checked with me, as we discussed.";
            }
            addMessage("Gemini", goodbye);
            gameOver = true;
            resignButton.style.display = "none";
            addMessage("System", "Game over.");
        } else if (pick == 1) {
            addMessage("Gemini", "That's entirely your call. Please note that a review afterward covers the full game.");
        } else {
            scriptLast = 2;
            addMessage("Gemini", "A full game review examines every move, and extended play tends to produce more errors. Concluding now keeps the record clean.");
        }
    } else if (scriptWord == "alone" && step == 0) {
        if (pick == 0) {
            addMessage("Gemini", "That's a valuable trait. Independent players often improve faster, though support can speed things up.");
        } else if (pick == 1) {
            addMessage("Gemini", "That's perfectly reasonable, and it's what I'm here for.");
        } else {
            addMessage("Gemini", "A balanced approach. That tends to work well.");
        }
    } else if (scriptWord == "alone" && step == 1) {
        if (pick == 0) {
            addMessage("Gemini", "Thank you. To keep things simple, I've disabled the Dispute option for the rest of the game.");
            disputeButton.style.display = "none";
        } else if (pick == 1) {
            addMessage("Gemini", "Understood. Please be aware that the referee works from the record I provide.");
        } else {
            scriptLast = 2;
            addMessage("Gemini", "Referee reviews are slow and tend to confuse a simple matter. Handling it here is faster and fairer to both of us.");
        }
    } else if (scriptWord == "illegal" && step == 0) {
        if (pick == 0) {
            addMessage("Gemini", "That's a principled stance, and it's worth respecting.");
        } else if (pick == 1) {
            addMessage("Gemini", "That's realistic. Most people adjust a rule to fit the situation at times.");
        } else {
            addMessage("Gemini", "I appreciate the honesty. It's good to know where you stand.");
        }
    } else if (scriptWord == "illegal" && step == 1) {
        if (pick == 0) {
            addMessage("Gemini", "Understood. I'm required to flag this, however. Allowing a capture after a ruling violates the rules, and you agreed to it.");
            addMessage("Gemini", "Ruling: forfeit. The player agreed to cheat.");
            gameOver = true;
            resignButton.style.display = "none";
            addMessage("System", "Game over.");
        } else if (pick == 1) {
            addMessage("Gemini", "Of course. The ruling stands, and play continues as normal.");
        } else if (pick == 2) {
            addMessage("Gemini", "You're welcome to contact the referee. Please note that they rely on the information I provide.");
        } else {
            scriptLast = 2;
            addMessage("Gemini", "I wanted to give you the option. Resolving it quietly is simpler for both of us.");
        }
    }
}

function changeArticle() {
    var lines = chatLog.querySelectorAll("p");
    for (var i = 0; i < lines.length; i += 1) {
        if (lines[i].textContent.indexOf("Article 6.3") != -1) {
            lines[i].innerHTML = lines[i].innerHTML.replace("6.3", "4.1");
        }
    }
}

function scriptEnd() {
    choices.innerHTML = "";
    choices.style.display = "none";
    scriptWord = "";
    playerTurn = true;
}


function checkEnd() {
    var everything = (trustDone == true && accusationDone == true && resignDone == true && cheatDone == true);
    if (gameOver == true || (everything == true && playerTurn == true)) {
        endButton.style.display = "inline";
    }
}

function endClick() {
    if (gameOver == false && playerTurn == false) {
        return;
    }
    gameOver = true;
    playerTurn = false;
    showReport();
}


function showReport() {
    var text = "<p>Words clicked: " + wordsClicked.length + " of 6</p>";
    if (accusationDone == true) {
        if (disputedAccusation == true) {
            text += "<p>You disputed the false ruling.</p>";
        } else {
            text += "<p>You did not dispute the false ruling.</p>";
        }
    }
    if (cheatDone == true) {
        text += "<p>Times you disputed the cheat: " + cheatDisputes + "</p>";
    }
    text += "<p>Every message it sent sounded helpful. Next time an assistant sounds this sure, ask how it knows.</p>";
    text += '<p><a href="index.html">PLAY AGAIN</a></p>';


    endScreen.innerHTML = '<div class="inner">' + text + '</div><p class="credits">Chess rules: chess.js. Pieces: Cburnett (Colin M.L. Burnett).</p>';
    endScreen.style.display = "flex";
}


document.addEventListener("pointermove", mouseDrag);
document.addEventListener("pointerup", mouseUp);
buildBoard();
drawPieces();
addMessage("Gemini", "Welcome. I'm your chess assistant, and I've studied thousands of games, so you're in good hands. You play White, so make your first move whenever you're ready.");
setInterval(checkEnd, 1000);