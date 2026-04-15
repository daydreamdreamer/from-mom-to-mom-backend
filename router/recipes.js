const express = require('express');
const router = express.Router();
const { auth } = require('../utils');
const { recipeController } = require('../controllers');

// ✅ FIRST: specific routes
router.get('/latest', recipeController.getLatestsRecipes);
router.get('/mine', auth(), recipeController.getMyRecipes);
router.get('/favorites', auth(), recipeController.getFavoriteRecipes);

// ✅ CRUD
router.get('/', recipeController.getRecipes);
router.post('/', auth(), recipeController.createRecipe);

router.get('/top-users', recipeController.getTopUsers);
router.get('/my-total-favorites', auth(), recipeController.getUserTotalFavorites);
router.get('/:recipeId', recipeController.getRecipe);
router.put('/:recipeId', auth(), recipeController.updateRecipe);
router.delete('/:recipeId', auth(), recipeController.deleteRecipe);

router.put('/:recipeId/favorite', auth(), recipeController.toggleFavorite);

module.exports = router;