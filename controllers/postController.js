const { Post } = require("../models/postModel");
const cloudinary = require("../utilities/cloudinary");
const { resHandler } = require("../utilities/resHandler");
const publicCache = require("../utilities/publicCache");

// Add Post
exports.addPost = async (req, res) => {
  try {
    const userId = req.userId;
    const { postTitle, shortDesc, postDesc } = req.body;

    if (!postTitle || !postDesc) {
      return res.status(400).json({
        success: false,
        message: "Title and description are required"
      });
    }

    let imageUrl = null;
    
    if (req.file) {
      try {
        const upload = await cloudinary.uploader.upload(req.file.path, {
          folder: "sportify_posts",
          resource_type: "image",
          quality: "auto:best",
          fetch_format: "auto",
        });
        imageUrl = upload.secure_url;
      } catch (error) {
        console.error("Upload error:", error);
        imageUrl = `/uploads/${req.file.filename}`;
      }
    }

    const post = await Post.create({
      postTitle,
      shortDesc: shortDesc || postDesc.substring(0, 150),
      postDesc,
      postImgUrl: imageUrl,
      postAuthorId: userId,
    });

    publicCache.delPrefix("posts:");
    return res.status(201).json({
      success: true,
      message: "Post created successfully",
      data: post
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get All Posts
exports.getAllPosts = async (req, res) => {
  try {
    const posts = await publicCache.getOrSet("posts:all", 120_000, () =>
      Post.find()
        .populate("postAuthorId", "username email")
        .sort({ createdAt: -1 })
        .lean()
    );

    res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=600");
    return res.status(200).json({
      success: true,
      message: "Posts fetched",
      posts: posts
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Server Error"
    });
  }
};

// Get Single Post
exports.getPostById = async (req, res) => {
  try {
    const { postId } = req.params;
    if (!postId) {
      return res.status(400).json({ success: false, message: "Post ID is required" });
    }

    const mongoose = require("mongoose");
    let post = null;

    if (mongoose.Types.ObjectId.isValid(postId)) {
      post = await Post.findById(postId).populate("postAuthorId", "username email");
    }

    if (!post) {
      const escapedPostId = String(postId).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      post = await Post.findOne({
        $or: [
          { slug: postId },
          { postTitle: new RegExp(`^${escapedPostId}$`, "i") }
        ]
      }).populate("postAuthorId", "username email");
    }
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found"
      });
    }
    
    res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=600");
    return res.status(200).json({
      success: true,
      message: "Post found",
      post: post
    });
  } catch (error) {
    console.error("Get post error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server Error"
    });
  }
};

// Delete Post
exports.deletePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const post = await Post.findByIdAndDelete(postId);
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found"
      });
    }
    
    publicCache.delPrefix("posts:");
    res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=600");
    return res.status(200).json({
      success: true,
      message: "Post deleted successfully"
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Server Error"
    });
  }
};

// Update Post
exports.updatePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const { postTitle, shortDesc, postDesc } = req.body;

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found"
      });
    }

    let imageUrl = post.postImgUrl;
    if (req.file) {
      const upload = await cloudinary.uploader.upload(req.file.path, {
        folder: "sportify_posts",
        resource_type: "image",
        quality: "auto:best",
        fetch_format: "auto",
      });
      imageUrl = upload.secure_url;
    }

    post.postTitle = postTitle || post.postTitle;
    post.shortDesc = shortDesc || post.shortDesc;
    post.postDesc = postDesc || post.postDesc;
    post.postImgUrl = imageUrl;
    await post.save();
    publicCache.delPrefix("posts:");

    return res.status(200).json({
      success: true,
      message: "Post updated successfully",
      data: post
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Server Error"
    });
  }
};