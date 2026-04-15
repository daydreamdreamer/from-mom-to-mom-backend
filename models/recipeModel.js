const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

const recipeSchema = new mongoose.Schema({
    recipeName: {
        type: String,
        required: true
    },
    cookingTime: {
        type: Number,
        required: true
    },
    ingredients: [{
        type: String,
        required: true
    }],
    preparationDetails: [{
        type: String,
        required: true
    }],
    category: {
        type: Number,
        required: true
    },
    //image
    favorites: [{
        type: ObjectId,
        ref: "User"
    }],
    author: {
        type: ObjectId,
        ref: "User"
    },
}, { timestamps: { createdAt: 'created_at' } });

module.exports = mongoose.model('Recipe', recipeSchema);