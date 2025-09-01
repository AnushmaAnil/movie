
-- 1. Users Table
CREATE TABLE Users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(15),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Movies Table
CREATE TABLE Movies (
    movie_id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    genre VARCHAR(50),
    duration INT, -- minutes
    language VARCHAR(50),
    release_date DATE,
    rating DECIMAL(2,1) -- like 8.5
);

-- 3. Theaters Table
CREATE TABLE Theaters (
    theater_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    location VARCHAR(200) NOT NULL
);

-- 4. Screens Table
CREATE TABLE Screens (
    screen_id INT AUTO_INCREMENT PRIMARY KEY,
    theater_id INT,
    screen_name VARCHAR(50),
    total_seats INT,
    FOREIGN KEY (theater_id) REFERENCES Theaters(theater_id)
);

-- 5. Shows Table
CREATE TABLE Shows (
    show_id INT AUTO_INCREMENT PRIMARY KEY,
    movie_id INT,
    screen_id INT,
    show_time DATETIME,
    price DECIMAL(10,2),
    FOREIGN KEY (movie_id) REFERENCES Movies(movie_id),
    FOREIGN KEY (screen_id) REFERENCES Screens(screen_id)
);

-- 6. Bookings Table
CREATE TABLE Bookings (
    booking_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    show_id INT,
    booking_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_amount DECIMAL(10,2),
    status VARCHAR(20) DEFAULT 'Booked',
    FOREIGN KEY (user_id) REFERENCES Users(user_id),
    FOREIGN KEY (show_id) REFERENCES Shows(show_id)
);

-- 7. Seats Table
CREATE TABLE Seats (
    seat_id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id INT,
    seat_number VARCHAR(10),
    FOREIGN KEY (booking_id) REFERENCES Bookings(booking_id)
);
--8.Admin Table
CREATE TABLE Admin (
    admin_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL
);



-- Users
INSERT INTO Users (name, email, password, phone) VALUES
('Anushma', 'anushma@example.com', 'pass123', '9876543210'),
('Rahul', 'rahul@example.com', 'rahul123', '9123456789');

-- Movies
INSERT INTO Movies (title, genre, duration, language, release_date, rating) VALUES
('Hridayapoorvam', 'Comedy/Drama',131 , 'Malayalam', '2025-08-28', 9.5),
('Lokah', 'Action/Comedy/Fantasy',131, 'Malayalam,Tamil', '2025-08-28', 9.0),
('Param Sundari','Comedy/Drama/Romantic',151,'Hindi','2025-08-29',8.0);

-- Theaters
INSERT INTO Theaters (name, location) VALUES
('PVR Cinemas', 'Kochi'),
('Shenoys', 'Kochi');

-- Screens
INSERT INTO Screens (theater_id, screen_name, total_seats) VALUES
(1, 'Screen 1', 100),
(1, 'Screen 2', 150),
(2, 'Screen A', 120);

-- Shows
INSERT INTO Shows (movie_id, screen_id, show_time, price) VALUES
(1, 1, '2025-08-30 18:00:00', 250.00),
(2, 2, '2025-08-30 21:00:00', 300.00),
(3, 3, '2025-08-31 20:00:00', 200.00);

-- Bookings
INSERT INTO Bookings (user_id, show_id, total_amount, status) VALUES
(1, 1, 500.00, 'Booked'),
(2, 2, 300.00, 'Booked');

-- Seats
INSERT INTO Seats (booking_id, seat_number) VALUES
(1, 'A1'),
(1, 'A2'),
(2, 'B5');

--Admin
INSERT INTO Admin (name, email, password) VALUES
('Admin', 'admin@example.com', 'admin123');





