require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const {
  createRoom,
  joinRoom,
  assignTeam,
  leaveRoom,
  getRoom,
} = require("./roomManager");
const {
  generateTournament,
  startMatch,
  startDiscussion,
  startEnchere,
  validatePlayerAnswer,
  checkMancheWinner,
} = require("./gameManager");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
});

app.get("/", (req, res) => {
  res.send("QuizzBATTLE2 Server is running !");
});

io.on("connection", (socket) => {
  console.log(`Joueur connecté : ${socket.id}`);

  // Créer une salle
  socket.on("create_room", ({ playerName, mode }) => {
    const room = createRoom(socket.id, playerName, mode);
    joinRoom(room.code, socket.id, playerName);
    socket.join(room.code);
    socket.emit("room_created", { code: room.code, room });
    console.log(`Salle créée : ${room.code} par ${playerName}`);
  });

  // Rejoindre une salle
  socket.on("join_room", ({ code, playerName }) => {
    const result = joinRoom(code, socket.id, playerName);
    if (result.error) {
      socket.emit("error", { message: result.error });
      return;
    }
    socket.join(code);
    socket.emit("room_joined", { room: result.room });
    io.to(code).emit("player_joined", {
      playerName,
      room: result.room,
    });
    console.log(`${playerName} a rejoint la salle ${code}`);
  });

  // Choisir une équipe
  socket.on("choose_team", ({ code, teamColor }) => {
    const result = assignTeam(code, socket.id, teamColor);
    if (result.error) {
      socket.emit("error", { message: result.error });
      return;
    }
    io.to(code).emit("team_updated", { room: result.room });
  });

  // Lancer le tournoi
  socket.on("start_tournament", ({ code }) => {
    const room = getRoom(code);
    if (!room) return socket.emit("error", { message: "Salle introuvable" });
    if (room.hostId !== socket.id)
      return socket.emit("error", { message: "Seul l'hôte peut lancer" });

    const tournament = generateTournament(room.teams);
    if (tournament.error)
      return socket.emit("error", { message: tournament.error });

    room.tournament = tournament;
    room.status = "playing";

    // Lancer le premier match
    const firstMatch = tournament.matches[0];
    startMatch(room, firstMatch.team1.color, firstMatch.team2.color);

    io.to(code).emit("tournament_started", {
      tournament,
      currentMatch: room.currentMatch,
    });
  });

  // Poser une question (mode discussion)
  socket.on("ask_discussion", async ({ code, question }) => {
    const room = getRoom(code);
    if (!room) return socket.emit("error", { message: "Salle introuvable" });

    const result = await startDiscussion(room, question);
    if (result.error)
      return socket.emit("error", { message: result.error });

    io.to(code).emit("discussion_started", {
      question,
      duration: result.duration,
    });

    // Timer automatique 10 secondes
    setTimeout(() => {
      io.to(code).emit("discussion_ended", {
        correctAnswer: result.correctAnswer,
      });
    }, result.duration * 1000);
  });

  // Poser une question (mode enchère)
  socket.on("ask_enchere", async ({ code, question }) => {
    const room = getRoom(code);
    if (!room) return socket.emit("error", { message: "Salle introuvable" });

    const result = await startEnchere(room, question);
    if (result.error)
      return socket.emit("error", { message: result.error });

    io.to(code).emit("enchere_started", {
      question,
      bidDuration: result.bidDuration,
      answerDuration: result.answerDuration,
    });

    // Timer mise 5 secondes
    setTimeout(() => {
      io.to(code).emit("enchere_bid_ended");

      // Timer réponse 30 secondes
      setTimeout(() => {
        io.to(code).emit("enchere_ended", {
          correctAnswer: result.correctAnswer,
        });
      }, result.answerDuration * 1000);
    }, result.bidDuration * 1000);
  });

  // Soumettre une réponse
  socket.on("submit_answer", async ({ code, answer }) => {
    const room = getRoom(code);
    if (!room) return socket.emit("error", { message: "Salle introuvable" });

    const result = await validatePlayerAnswer(room, socket.id, answer);
    if (result.error)
      return socket.emit("error", { message: result.error });

    io.to(code).emit("answer_result", {
      playerId: socket.id,
      ...result,
    });

    const mancheResult = checkMancheWinner(room);
    if (mancheResult) {
      io.to(code).emit("manche_result", mancheResult);
    }
  });

  socket.on("disconnect", () => {
    console.log(`Joueur déconnecté : ${socket.id}`);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Serveur QuizzBATTLE2 démarré sur le port ${PORT}`);
});
