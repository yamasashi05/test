module.exports = (req, res, next) => {
  req.user = { id: 1, name: "Test User" }; // fake user
  next();
};
