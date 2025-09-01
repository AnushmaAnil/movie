import express from "express";
import mysql from "mysql2/promise";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "1231",
  database: process.env.DB_NAME || "movie_ticket_booking",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

const SECRET_KEY = process.env.JWT_SECRET || "your-secret-key";

// =======================
// JWT Middleware
// =======================
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "No token provided" });

  const token = authHeader.split(" ")[1];
  jwt.verify(token, SECRET_KEY, (err, decoded) => {
    if (err) return res.status(403).json({ error: "Invalid token" });
    req.user = decoded;
    next();
  });
};

const authenticateAdmin = (req, res, next) => {
  authenticate(req, res, () => {
    if (req.user.role !== "admin")
      return res.status(403).json({ error: "Admin access required" });
    next();
  });
};

// =======================
// ROUTES
// =======================

// Get all movies
app.get("/api/movies", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT movie_id, title, genre, duration, language, release_date, rating FROM Movies"
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database query failed" });
  }
});

// Get showtimes for a specific movie
app.get("/api/showtimes/:movieId", async (req, res) => {
  const { movieId } = req.params;
  try {
    const [rows] = await pool.query(
      `SELECT s.show_id, s.show_time, s.price, t.name AS theater_name, sn.screen_name, sn.total_seats
       FROM Shows s
       JOIN Screens sn ON s.screen_id = sn.screen_id
       JOIN Theaters t ON sn.theater_id = t.theater_id
       WHERE s.movie_id = ?`,
      [movieId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database query failed" });
  }
});

// Get booked seats for a specific show
app.get("/api/seats/:showId", async (req, res) => {
  const { showId } = req.params;
  try {
    const [rows] = await pool.query(
      `SELECT seat_number FROM Seats WHERE booking_id IN 
       (SELECT booking_id FROM Bookings WHERE show_id = ?)`,
      [showId]
    );
    const bookedSeats = rows.map((r) => r.seat_number);
    res.json(bookedSeats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database query failed" });
  }
});

// User registration
app.post("/api/register", async (req, res) => {
  const { name, email, password, phone } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    await pool.query(
      "INSERT INTO Users (name, email, password, phone) VALUES (?, ?, ?, ?)",
      [name, email, hashedPassword, phone]
    );
    res.status(201).json({ message: "User registered successfully!" });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: "Email already exists or invalid data." });
  }
});

// User login
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  try {
    const [rows] = await pool.query("SELECT * FROM Users WHERE email = ?", [email]);
    if (rows.length === 0)
      return res.status(401).json({ error: "Invalid email or password." });

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match)
      return res.status(401).json({ error: "Invalid email or password." });

    const userRole = email === "admin@admin.com" ? "admin" : "user";
    const token = jwt.sign(
      { user_id: user.user_id, role: userRole },
      SECRET_KEY,
      { expiresIn: "2h" }
    );

    res.json({
      user: { user_id: user.user_id, name: user.name, email: user.email, role: userRole },
      token,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Book tickets (transactional)
app.post("/api/bookings", authenticate, async (req, res) => {
  const { showId, totalAmount, seatNumbers } = req.body;
  const userId = req.user.user_id;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Check seat availability
    const [existingSeats] = await conn.query(
      `SELECT seat_number FROM Seats WHERE seat_number IN (?) AND booking_id IN 
       (SELECT booking_id FROM Bookings WHERE show_id = ?)`,
      [seatNumbers, showId]
    );
    if (existingSeats.length > 0) {
      await conn.rollback();
      return res.status(400).json({
        error: "Some seats are already booked",
        bookedSeats: existingSeats.map((s) => s.seat_number),
      });
    }

    // Insert booking
    const [bookingResult] = await conn.query(
      "INSERT INTO Bookings (user_id, show_id, total_amount, status) VALUES (?, ?, ?, 'Booked')",
      [userId, showId, totalAmount]
    );
    const bookingId = bookingResult.insertId;

    // Insert seats
    const seatValues = seatNumbers.map((seat) => [bookingId, seat]);
    await conn.query("INSERT INTO Seats (booking_id, seat_number) VALUES ?", [seatValues]);

    await conn.commit();
    res.status(201).json({ message: "Tickets booked successfully!", bookingId });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: "Failed to book tickets." });
  } finally {
    conn.release();
  }
});

// -------------------- GET ALL THEATERS --------------------
app.get("/api/theaters", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT name, location FROM Theaters"
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch theaters." });
  }
});
// -------------------- GET ALL THEATERS END --------------------
// =======================
// ADMIN ROUTES
// =======================
// -------------------- ADMIN LOGIN --------------------
app.post("/api/admin/login", async (req, res) => {
  const { email, password } = req.body;
  try {
    const [rows] = await pool.query("SELECT * FROM Admin WHERE email = ?", [email]);
    if (rows.length === 0) return res.status(401).json({ error: "Admin not found" });

    const admin = rows[0];
    const match = await bcrypt.compare(password, admin.password);
    if (!match) return res.status(401).json({ error: "Invalid password" });

    const token = jwt.sign({ admin_id: admin.admin_id, role: "admin" }, SECRET_KEY, { expiresIn: "2h" });
    res.json({ message: "Admin logged in", token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});
// -------------------- ADMIN LOGIN END --------------------
// Add a new movie
app.post("/api/admin/movies", authenticateAdmin, async (req, res) => {
  const { title, genre, duration, language, release_date, rating } = req.body;
  try {
    const [result] = await pool.query(
      "INSERT INTO Movies (title, genre, duration, language, release_date, rating) VALUES (?, ?, ?, ?, ?, ?)",
      [title, genre, duration, language, release_date, rating]
    );
    res.status(201).json({ message: "Movie added successfully!", movieId: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to add movie." });
  }
});

// View all bookings
app.get("/api/admin/bookings", authenticateAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT b.booking_id, u.name AS user_name, m.title AS movie_title, s.show_time, b.total_amount, b.status
       FROM Bookings b
       JOIN Users u ON b.user_id = u.user_id
       JOIN Shows s ON b.show_id = s.show_id
       JOIN Movies m ON s.movie_id = m.movie_id`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database query failed." });
  }
});
// -------------------- UPDATE MOVIE --------------------
app.put("/api/admin/movies/:id", authenticateAdmin, async (req, res) => {
  const { id } = req.params;
  const { title, genre, duration, language, release_date, rating } = req.body;
  try {
    await pool.query(
      "UPDATE Movies SET title=?, genre=?, duration=?, language=?, release_date=?, rating=? WHERE movie_id=?",
      [title, genre, duration, language, release_date, rating, id]
    );
    res.json({ message: "Movie updated successfully!" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update movie." });
  }
});
// -------------------- UPDATE MOVIE END --------------------
// -------------------- DELETE MOVIE --------------------
app.delete("/api/admin/movies/:id", authenticateAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM Movies WHERE movie_id=?", [id]);
    res.json({ message: "Movie deleted successfully!" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete movie." });
  }
});
// -------------------- DELETE MOVIE END --------------------

// =======================
app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

