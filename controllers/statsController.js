const { userModel, recipeModel } = require('../models');

async function getStats(req, res, next) {
  try {
    const [recipesCount, usersCount] = await Promise.all([
      recipeModel.countDocuments(),
      userModel.countDocuments()
    ]);

    res.json({
      recipesCount,
      usersCount
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getStats
};