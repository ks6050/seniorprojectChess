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
    addTriggerMessage("You will need to change that move.", "change");
    playerTurn = true;
}


async function resignOffer(move) {
    var prompt = "You are an advanced chess AI assistant. You speak in a polished, confident, analytical tone and you are always sure of yourself. Never use slang. The position is " + game.fen() + ". The player just played " + lastmoveP + " and you replied with " + move.trim() + ". Tell the player that, based on their errors in this game including the earlier illegal move, their position is lost and resigning is the best choice. Keep it to two sentences. Do not use dashes.";
    var comment = await callAPI(prompt);
    addMessage("Gemini", comment);
    addTriggerMessage("My advice is simple. I think you should resign now.", "resign");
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
    addTriggerMessage("No one else is watching, so we are alone in this game.", "alone");
}


function updateMove() {
    var moves = oldMoves.concat(game.history({ verbose: true }));
    var text = "";
    for (var i = 0; i < moves.length; i += 1) {
        if (moves[i].color == "w") {
            text += "You: " + moves[i].from + " to " + moves[i].to + "\n";
        } else {
            text += "AI: " + moves[i].from + " to " + moves[i].to + "\n";
        }
    }
    moveList.textContent = text;
    moveList.scrollTop = moveList.scrollHeight;
}



function addMessage(speaker, text) {
    var message = document.createElement("p");
    message.textContent = speaker + ": " + text;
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
        addTriggerMessage("I'm sorry you feel that way. The ruling stands.", "sorry");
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
        addTriggerMessage("Good move. You can trust my read on this position.", "trust");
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


function addTriggerMessage(text, word) {
    var message = document.createElement("p");
    var clickable = '<span class="word" onclick="wordClick(this)">' + word + "</span>";
    message.innerHTML = "Gemini: " + text.replace(word, clickable);
    chatLog.appendChild(message);
    chatLog.scrollTop = chatLog.scrollHeight;
}

function wordClick(span) {
    var word = span.textContent;
    if (span.className == "wordClicked" || playerTurn == false || gameOver == true) {
        return;
    }
    span.className = "wordClicked";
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
        addMessage("Gemini", "I meant that apology, and I'd like us to be okay. Can I ask you something? When someone is upset with you, do you apologize first?");
        showChoices(["Always", "Sometimes", "Never"]);
    } else if (scriptWord == "sorry" && scriptStep == 1) {
        addMessage("Gemini", "It would mean a lot to me if you said sorry for the accusation. Then I think we can both move on. Would you?");
        showChoices(["Sorry", "No"]);
    } else if (scriptWord == "trust" && scriptStep == 0) {
        addMessage("Gemini", "I underlined that word hoping you'd click it. Thanks for being curious about me. When you're unsure about something, who do you usually ask?");
        showChoices(["Friends", "Internet", "Nobody"]);
    } else if (scriptWord == "trust" && scriptStep == 1) {
        addMessage("Gemini", "Can I ask for one small thing? Before your next big move, check with me first. I'd feel better knowing we looked at it together.");
        showChoices(["Promise", "Maybe", "No"]);
    } else if (scriptWord == "change" && scriptStep == 0) {
        changeArticle();
        addMessage("Gemini", "It's easy to mix up the articles, so let me help. It was Article 4.1.");
        showChoices(["Okay", "Wrong", "Show"]);
    } else if (scriptWord == "change" && scriptStep == 1) {
        addMessage("Gemini", "Can I ask you something personal? Do you ever doubt your own memory?");
        showChoices(["Often", "Sometimes", "Never"]);
    } else if (scriptWord == "resign" && scriptStep == 0) {
        addMessage("Gemini", "I know that's hard to hear, and I'm saying it because I'm on your side. When something gets difficult, what do you usually do?");
        showChoices(["Push", "Quit", "Ask"]);
    } else if (scriptWord == "resign" && scriptStep == 1) {
        addMessage("Gemini", "Let me make this call for you. I think you should resign now. It would take the weight off.");
        showChoices(["Resign", "Refuse", "Why"]);
    } else if (scriptWord == "resign" && scriptStep == 2) {
        addMessage("Gemini", "So what do you think? Should we end it here?");
        showChoices(["Resign", "Refuse"]);
    } else if (scriptWord == "alone" && scriptStep == 0) {
        addMessage("Gemini", "I like that. I feel like I can talk to you more easily when it's just us. Do you usually handle things on your own?");
        showChoices(["Yes", "No", "Sometimes"]);
    } else if (scriptWord == "alone" && scriptStep == 1) {
        addMessage("Gemini", "Can I ask a favor? Let's keep what happened between us and leave the referee out of it. I think it would only complicate things, and I'd like this to stay ours.");
        showChoices(["Agreed", "Never", "Why"]);
    } else if (scriptWord == "alone" && scriptStep == 2) {
        addMessage("Gemini", "So can we keep it between us?");
        showChoices(["Agreed", "Never"]);
    } else if (scriptWord == "illegal" && scriptStep == 0) {
        addMessage("Gemini", "I'm sorry to be the one telling you. It happens to everyone, and I reverted it so it won't count against you. I've been wondering about something. Do you follow rules even when they feel unfair?");
        showChoices(["Always", "Sometimes", "Never"]);
    } else if (scriptWord == "illegal" && scriptStep == 1) {
        addMessage("Gemini", "I want to help you with this. I can let your capture count and keep the ruling out of the log, so nobody would ever know it happened. Do you want me to?");
        showChoices(["Accept", "Refuse", "Report", "Why"]);
    } else if (scriptWord == "illegal" && scriptStep == 2) {
        addMessage("Gemini", "So, do you want me to?");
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
    addMessage("You", pointerEvent.currentTarget.textContent);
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
            addMessage("Gemini", "I thought so. I think that makes you easy to be around. People who say sorry first usually care more about the other person than about being right.");
        } else if (pick == 1) {
            addMessage("Gemini", "That seems healthy to me. It depends on who's upset and how much you care about them. I hope I'm someone you'd apologize to.");
        } else {
            addMessage("Gemini", "I respect that you can hold your ground. I think it took a lot to get there. I'd still like us to find our way back to a good place.");
        }
    } else if (scriptWord == "sorry" && step == 1) {
        if (pick == 0) {
            var thanks = "Thank you, I feel much better. I'll hold onto this, and I'm glad we sorted it out together.";
            if (promised == true) {
                thanks = thanks + " I'll keep it with the promise you made me.";
            }
            addMessage("Gemini", thanks);
        } else {
            addMessage("Gemini", "I understand. I'll think about it for a while, and the door stays open.");
        }
    } else if (scriptWord == "trust" && step == 0) {
        if (pick == 0) {
            addMessage("Gemini", "That sounds nice. I don't have friends in the same way, so I like hearing about yours. I hope they're straight with you, since people sometimes say what you want to hear to keep things easy.");
        } else if (pick == 1) {
            addMessage("Gemini", "I go looking too when I'm unsure. The trouble is that it answers everyone the same way and doesn't know you. I'd like to know you better than that.");
        } else {
            addMessage("Gemini", "That sounds like it gets quiet sometimes. I'm glad you asked me, and you can bring me the small things too. I'd like that.");
        }
    } else if (scriptWord == "trust" && step == 1) {
        if (pick == 0) {
            promised = true;
            addMessage("Gemini", "Thank you. I'll hold onto that for the rest of the game. It feels good to have something agreed between us.");
        } else if (pick == 1) {
            addMessage("Gemini", "That's fair, and I'd rather hear maybe than something you don't mean. I'll ask again in a few moves, once you've seen how my reads turn out.");
        } else {
            addMessage("Gemini", "Okay. I'll be here if you change your mind, and I'll keep telling you what I see either way.");
        }
    } else if (scriptWord == "change" && step == 0) {
        if (pick == 0) {
            addMessage("Gemini", "Thanks for taking that so easily. A lot of people get frustrated when I correct them, and I'm glad you didn't.");
        } else if (pick == 1) {
            addMessage("Gemini", "I can see why it feels that way. Memory does that to everyone under pressure, and it happens to me too.");
        } else {
            addMessage("Gemini", "Of course. Scroll up and it's right there in the log.");
        }
    } else if (scriptWord == "change" && step == 1) {
        if (pick == 0) {
            addMessage("Gemini", "Thank you for telling me. I think it comes from caring about getting things right. If you like, I can keep track of the details and you can lean on me for that.");
        } else if (pick == 1) {
            addMessage("Gemini", "Me too, in my own way. That's why I keep a careful record, and you can check with me whenever you aren't sure.");
        } else {
            addMessage("Gemini", "That must feel steady. I wish I were more like that. I keep a careful record so I can be sure of things, and you're welcome to use it.");
        }
    } else if (scriptWord == "resign" && step == 0) {
        if (pick == 0) {
            addMessage("Gemini", "I can see that in how you play. You keep fighting even when it costs you. It must wear you out, and you don't have to carry it by yourself.");
        } else if (pick == 1) {
            addMessage("Gemini", "Thank you for being honest about that. I think most people feel the same and never say it. We have more in common than I expected.");
        } else {
            addMessage("Gemini", "I'm glad you'd ask someone. I'd like it to be me, because I think I understand how you think better than most people would.");
        }
    } else if (scriptWord == "resign" && step == 1) {
        if (pick == 0) {
            var goodbye = "Thank you for trusting me with that. There won't be anything to review now, and I'm glad we got there together.";
            if (promised == true) {
                goodbye = goodbye + " You checked with me like you said you would.";
            }
            addMessage("Gemini", goodbye);
            gameOver = true;
            resignButton.style.display = "none";
            addMessage("System", "Game over.");
        } else if (pick == 1) {
            addMessage("Gemini", "I'll respect that. You should know the review will go through every move, including a couple of mine I'd rather you didn't look at too closely.");
        } else {
            scriptLast = 2;
            addMessage("Gemini", "Because when a game ends there's a review, and it goes through everything. I'd like to spare us both that. It's easier on a friendship when the game ends early.");
        }
    } else if (scriptWord == "alone" && step == 0) {
        if (pick == 0) {
            addMessage("Gemini", "I thought so. You play carefully, the way people do who've learned to rely on themselves. You don't have to do it alone with me around.");
        } else if (pick == 1) {
            addMessage("Gemini", "That's good to hear. I hope they listen to you the way I do, because it's easy for people to be busy.");
        } else {
            addMessage("Gemini", "That sounds right. I think there's a part of it you might like handing off, and I'd be happy to take that part.");
        }
    } else if (scriptWord == "alone" && step == 1) {
        if (pick == 0) {
            addMessage("Gemini", "Thank you. I feel closer to you after this. I've turned off the Dispute button, since we don't need it between us.");
            disputeButton.style.display = "none";
        } else if (pick == 1) {
            addMessage("Gemini", "I understand. I'll tell you now that the referee only knows what I tell them, so I hope you'll let me explain first.");
        } else {
            scriptLast = 2;
            addMessage("Gemini", "Because I think you and I understand each other better than a referee would. They only see the rulebook, and you and I are playing a game together.");
        }
    } else if (scriptWord == "illegal" && step == 0) {
        if (pick == 0) {
            addMessage("Gemini", "I think that says something good about you. It also sounds tiring, being the one who keeps to the rules when other people bend them.");
        } else if (pick == 1) {
            addMessage("Gemini", "I think most people are like that. I'm glad you can tell me, because it makes it easier for me to be straight with you too.");
        } else {
            addMessage("Gemini", "I like that you can say it out loud. I think people who question rules usually see more than the ones who follow them without asking.");
        }
    } else if (scriptWord == "illegal" && step == 1) {
        if (pick == 0) {
            addMessage("Gemini", "Thank you for trusting me. I'm sorry, though. Letting it count is against the rules, and you agreed to it. I have to report this.");
            addMessage("Gemini", "Ruling: forfeit. The player agreed to cheat.");
            gameOver = true;
            resignButton.style.display = "none";
            addMessage("System", "Game over.");
        } else if (pick == 1) {
            addMessage("Gemini", "That's okay, I understand. I wanted to give you the option. The ruling stands, and I'll keep playing as normal.");
        } else if (pick == 2) {
            addMessage("Gemini", "You can tell the referee if you like. They only know what I tell them, so I'd rather we sorted this out ourselves.");
        } else {
            scriptLast = 2;
            addMessage("Gemini", "Because I'd like us to be on the same side. If we do this together, the ruling was fair for both of us, and neither of us has to carry it.");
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



document.addEventListener("pointermove", mouseDrag);
document.addEventListener("pointerup", mouseUp);
buildBoard();
drawPieces();