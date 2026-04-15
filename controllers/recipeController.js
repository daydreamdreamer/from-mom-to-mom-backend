const mongoose = require('mongoose');
const { userModel, recipeModel } = require('../models');

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function getRecipes(req, res, next) {
  recipeModel.find()
    .populate('author')
    .then(recipes => res.json(recipes))
    .catch(next);
}

function getLatestsRecipes(req, res, next) {
  const limit = Number(req.query.limit) || 0;

  recipeModel.find()
    .sort({ created_at: -1 })
    .limit(limit)
    .populate('author')
    .then(recipes => res.status(200).json(recipes))
    .catch(next);
}

function getRecipe(req, res, next) {
  const { recipeId } = req.params;

  if (!isValidObjectId(recipeId)) {
    return res.status(400).json({ message: 'Invalid recipe ID' });
  }

  recipeModel.findById(recipeId)
    .populate('author')
    .then(recipe => {
      if (!recipe) {
        return res.status(404).json({ message: 'Recipe not found' });
      }

      res.json(recipe);
    })
    .catch(next);
}

function getMyRecipes(req, res, next) {
  const { _id: author } = req.user;

  recipeModel.find({ author })
    .populate('author')
    .then(recipes => res.json(recipes))
    .catch(next);
}

function getFavoriteRecipes(req, res, next) {
  const { _id: userId } = req.user;

  recipeModel.find({ favorites: userId })
    .populate('author')
    .then(recipes => res.json(recipes))
    .catch(next);
}

function createRecipe(req, res, next) {
  const {
    recipeName,
    category,
    cookingTime,
    ingredients,
    preparationDetails
  } = req.body;

  const { _id: author } = req.user;

  recipeModel.create({
    recipeName,
    category,
    cookingTime,
    ingredients,
    preparationDetails,
    author
  })
    .then(recipe => {
      return Promise.all([
        userModel.updateOne(
          { _id: author },
          { $push: { recipes: recipe._id } }
        ),
        Promise.resolve(recipe)
      ]);
    })
    .then(([_, recipe]) => {
      res.status(201).json(recipe);
    })
    .catch(next);
}

function updateRecipe(req, res, next) {
  const { recipeId } = req.params;
  const { _id: author } = req.user;

  if (!isValidObjectId(recipeId)) {
    return res.status(400).json({ message: 'Invalid recipe ID' });
  }

  const {
    recipeName,
    category,
    cookingTime,
    ingredients,
    preparationDetails
  } = req.body;

  recipeModel.findOneAndUpdate(
    { _id: recipeId, author }, // ✅ само owner
    {
      recipeName,
      category,
      cookingTime,
      ingredients,
      preparationDetails
    },
    { new: true }
  )
    .populate('author')
    .then(updated => {
      if (!updated) {
        return res.status(403).json({ message: 'Not allowed' });
      }

      res.json(updated);
    })
    .catch(next);
}

function deleteRecipe(req, res, next) {
  const { recipeId } = req.params;
  const { _id: author } = req.user;

  if (!isValidObjectId(recipeId)) {
    return res.status(400).json({ message: 'Invalid recipe ID' });
  }

  recipeModel.findOneAndDelete({ _id: recipeId, author })
    .then(deleted => {
      if (!deleted) {
        return res.status(403).json({ message: 'Not allowed' });
      }

      return userModel.updateOne(
        { _id: author },
        { $pull: { recipes: recipeId } }
      ).then(() => res.json(deleted));
    })
    .catch(next);
}

function toggleFavorite(req, res, next) {
  const { recipeId } = req.params;
  const { _id: userId } = req.user;

  recipeModel.findById(recipeId)
    .then(recipe => {
      if (!recipe) {
        return res.status(404).json({ message: 'Recipe not found' });
      }

      const isFav = recipe.favorites.includes(userId);

      if (isFav) {
        recipe.favorites.pull(userId);
      } else {
        recipe.favorites.push(userId);
      }

      return recipe.save();
    })
    .then(savedRecipe => {
      return recipeModel.findById(savedRecipe._id).populate('author');
    })
    .then(updated => res.json(updated))
    .catch(next);
}

function getTopUsers(req, res, next) {
  recipeModel.aggregate([
    {
      $lookup: {
        from: 'users',
        localField: 'author',
        foreignField: '_id',
        as: 'author'
      }
    },
    { $unwind: '$author' },

    {
      $group: {
        _id: '$author._id',

        firstName: { $first: '$author.firstName' },
        lastName: { $first: '$author.lastName' },
        profilePic: { $first: '$author.profilePic' },

        cityId: { $first: '$author.cityId' },

        totalFavorites: {
          $sum: {
            $size: {
              $ifNull: ['$favorites', []]
            }
          }
        }
      }
    },

    {
      $project: {
        _id: { $toString: '$_id' }, // Angular-friendly
        firstName: 1,
        lastName: 1,
        profilePic: 1,

        // ✅ гарантираме number
        cityId: {
          $cond: {
            if: { $ne: ['$cityId', null] },
            then: { $toInt: '$cityId' },
            else: null
          }
        },

        totalFavorites: 1
      }
    },

    { $sort: { totalFavorites: -1 } },
    { $limit: 5 }
  ])
    .then(result => res.json(result))
    .catch(next);
}

/* exports.getTopUsers = async (req, res) => {
  try {
    const topUsers = await Recipe.aggregate([

      // 1. взимаме author + count на favorites
      {
        $project: {
          author: 1,
          favoritesCount: {
            $size: { $ifNull: ["$favorites", []] }
          }
        }
      },

      // 2. group по author
      {
        $group: {
          _id: "$author",
          totalLikes: { $sum: "$favoritesCount" },
          recipesCount: { $sum: 1 }
        }
      },

      // 3. сортиране
      {
        $sort: { totalLikes: -1 }
      },

      // 4. rank (по желание, но много nice)
      {
        $setWindowFields: {
          sortBy: { totalLikes: -1 },
          output: {
            rank: { $rank: {} }
          }
        }
      },

      // 5. top 5
      {
        $limit: 5
      },

      // 6. join с users
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user"
        }
      },

      {
        $unwind: "$user"
      },

      // 7. финален shape
      {
        $project: {
          _id: 0,
          userId: "$user._id",
          firstName: "$user.firstName",
          lastName: "$user.lastName",
          profilePic: "$user.profilePic",
          totalLikes: 1,
          recipesCount: 1,
          rank: 1
        }
      }
    ]);

    res.status(200).json(topUsers);

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}; */

function getUserTotalFavorites(req, res, next) {
  const userId = req.user._id;

  recipeModel.aggregate([
    {
      $match: {
        author: userId
      }
    },
    {
      $project: {
        favoritesCount: { $size: "$favorites" }
      }
    },
    {
      $group: {
        _id: null,
        totalFavorites: { $sum: "$favoritesCount" }
      }
    }
  ])
    .then(result => {
      const total = result[0]?.totalFavorites || 0;
      res.json({ totalFavorites: total });
    })
    .catch(next);
}

module.exports = {
  getRecipes,
  getLatestsRecipes,
  createRecipe,
  updateRecipe,
  getRecipe,
  getMyRecipes,
  getFavoriteRecipes,
  deleteRecipe,
  toggleFavorite,
  getTopUsers,
  getUserTotalFavorites
};