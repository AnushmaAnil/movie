import bcrypt from "bcryptjs";

const hashPassword = async () => {
  const password = "admin123"; // your desired admin password
  const hash = await bcrypt.hash(password, 10);
  console.log("Hashed password:", hash);
};

hashPassword();
