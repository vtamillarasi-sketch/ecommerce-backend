const Product = require("../models/product");
const Order = require("../models/order");
const axios = require("axios");

// @desc    Get product recommendations based on user behavior
// @route   GET /api/analytics/recommendations
// @access  Private
const getRecommendations = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Step 1: Get user's order history
    const userOrders = await Order.find({ user: userId }).populate("orderItems.product");

    // Step 2: Extract purchased categories and product tags
    const purchasedCategories = [];
    const purchasedTags = [];

    userOrders.forEach((order) => {
      order.orderItems.forEach((item) => {
        if (item.product) {
          purchasedCategories.push(item.product.category);
          if (item.product.tags) purchasedTags.push(...item.product.tags);
        }
      });
    });

    // Step 3: Build user behavior payload for RapidMiner
    const userBehaviorData = {
      userId,
      purchasedCategories: [...new Set(purchasedCategories)],
      purchasedTags: [...new Set(purchasedTags)],
      orderCount: userOrders.length,
    };

    let recommendedProducts = [];

    // Step 4: Call RapidMiner API if configured
    if (process.env.RAPIDMINER_URL && process.env.RAPIDMINER_TOKEN) {
      try {
        const rapidMinerResponse = await axios.post(
          `${process.env.RAPIDMINER_URL}/api/v1/prediction`,
          {
            data: [userBehaviorData],
          },
          {
            headers: {
              Authorization: `Bearer ${process.env.RAPIDMINER_TOKEN}`,
              "Content-Type": "application/json",
            },
          }
        );

        const predictedCategories = rapidMinerResponse.data?.predictions?.categories || [];

        if (predictedCategories.length > 0) {
          recommendedProducts = await Product.find({
            category: { $in: predictedCategories },
            isActive: true,
          }).limit(10);
        }
      } catch (rmError) {
        console.warn("RapidMiner API error, falling back to local logic:", rmError.message);
      }
    }

    // Step 5: Fallback — local recommendation logic
    if (recommendedProducts.length === 0) {
      if (purchasedCategories.length > 0) {
        recommendedProducts = await Product.find({
          category: { $in: purchasedCategories },
          isActive: true,
        })
          .sort({ ratings: -1 })
          .limit(10);
      } else {
        // New user: recommend top-rated products
        recommendedProducts = await Product.find({ isActive: true })
          .sort({ ratings: -1, numReviews: -1 })
          .limit(10);
      }
    }

    res.json({
      success: true,
      userBehavior: userBehaviorData,
      recommendations: recommendedProducts,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get trending products (most ordered)
// @route   GET /api/analytics/trending
// @access  Public
const getTrendingProducts = async (req, res, next) => {
  try {
    const trending = await Order.aggregate([
      { $unwind: "$orderItems" },
      {
        $group: {
          _id: "$orderItems.product",
          totalOrdered: { $sum: "$orderItems.quantity" },
        },
      },
      { $sort: { totalOrdered: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      { $match: { "product.isActive": true } },
      {
        $project: {
          product: 1,
          totalOrdered: 1,
        },
      },
    ]);

    res.json({ success: true, trending });
  } catch (error) {
    next(error);
  }
};

module.exports = { getRecommendations, getTrendingProducts };