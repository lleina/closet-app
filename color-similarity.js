/**
 * Color-Based Similarity Engine using TensorFlow.js
 * Extracts color features from clothing images and computes similarity scores
 */

const tf = require('@tensorflow/tfjs-node');
const fs = require('fs');
const path = require('path');

class ColorSimilarityEngine {
  constructor() {
    this.colorCache = new Map();
  }

  /**
   * Extract color histogram from image buffer
   * Returns a normalized distribution of colors in RGB space
   */
  async extractColorHistogram(imagePath, bins = 8) {
    // Check cache first
    if (this.colorCache.has(imagePath)) {
      return this.colorCache.get(imagePath);
    }

    try {
      const imageBuffer = fs.readFileSync(imagePath);
      const decodedImage = tf.node.decodeImage(imageBuffer, 3); // RGB channels
      
      // Resize to standard size for faster processing
      const resized = tf.image.resizeBilinear(decodedImage, [128, 128]);
      
      // Normalize to 0-1 range
      const normalized = resized.div(255.0);
      
      // Calculate color histogram
      const histogram = await this.calculateHistogram(normalized, bins);
      
      // Clean up tensors
      decodedImage.dispose();
      resized.dispose();
      normalized.dispose();
      
      // Cache the result
      this.colorCache.set(imagePath, histogram);
      
      return histogram;
    } catch (error) {
      console.error(`Error extracting color histogram from ${imagePath}:`, error);
      return null;
    }
  }

  /**
   * Calculate RGB histogram
   */
  async calculateHistogram(imageTensor, bins) {
    const pixels = await imageTensor.data();
    const histogram = new Array(bins * 3).fill(0);
    const step = 1.0 / bins;
    
    // Process each pixel
    for (let i = 0; i < pixels.length; i += 3) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      
      // Determine which bin each color channel falls into
      const rBin = Math.min(Math.floor(r / step), bins - 1);
      const gBin = Math.min(Math.floor(g / step), bins - 1);
      const bBin = Math.min(Math.floor(b / step), bins - 1);
      
      histogram[rBin]++;
      histogram[bins + gBin]++;
      histogram[bins * 2 + bBin]++;
    }
    
    // Normalize histogram
    const totalPixels = pixels.length / 3;
    return histogram.map(count => count / totalPixels);
  }

  /**
   * Extract dominant colors from image
   */
  async extractDominantColors(imagePath, numColors = 5) {
    try {
      const imageBuffer = fs.readFileSync(imagePath);
      const decodedImage = tf.node.decodeImage(imageBuffer, 3);
      
      // Resize for faster processing
      const resized = tf.image.resizeBilinear(decodedImage, [64, 64]);
      
      // Flatten and get pixel values
      const pixels = await resized.data();
      
      // Simple k-means-like clustering to find dominant colors
      const colors = [];
      const sampleSize = Math.min(100, pixels.length / 3);
      const step = Math.floor(pixels.length / (sampleSize * 3));
      
      for (let i = 0; i < pixels.length; i += step * 3) {
        if (colors.length >= numColors) break;
        colors.push({
          r: pixels[i],
          g: pixels[i + 1],
          b: pixels[i + 2]
        });
      }
      
      decodedImage.dispose();
      resized.dispose();
      
      return colors.slice(0, numColors);
    } catch (error) {
      console.error(`Error extracting dominant colors from ${imagePath}:`, error);
      return [];
    }
  }

  /**
   * Calculate cosine similarity between two histograms
   */
  cosineSimilarity(hist1, hist2) {
    if (!hist1 || !hist2 || hist1.length !== hist2.length) {
      return 0;
    }

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (let i = 0; i < hist1.length; i++) {
      dotProduct += hist1[i] * hist2[i];
      norm1 += hist1[i] * hist1[i];
      norm2 += hist2[i] * hist2[i];
    }

    if (norm1 === 0 || norm2 === 0) {
      return 0;
    }

    return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
  }

  /**
   * Find similar items based on color similarity
   */
  async findSimilarItems(targetPath, candidatePaths, topK = 5) {
    const targetHist = await this.extractColorHistogram(targetPath);
    if (!targetHist) {
      return [];
    }

    const similarities = [];

    for (const candidatePath of candidatePaths) {
      if (candidatePath === targetPath) continue;

      const candidateHist = await this.extractColorHistogram(candidatePath);
      if (!candidateHist) continue;

      const similarity = this.cosineSimilarity(targetHist, candidateHist);
      
      similarities.push({
        path: candidatePath,
        similarity: similarity,
        score: (similarity * 100).toFixed(2)
      });
    }

    // Sort by similarity (descending) and return top K
    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK);
  }

  /**
   * Calculate outfit color harmony score
   * Measures how well the colors in an outfit work together
   */
  async calculateOutfitHarmony(itemPaths) {
    if (itemPaths.length < 2) {
      return { score: 100, analysis: 'Single item' };
    }

    const histograms = [];
    for (const itemPath of itemPaths) {
      const hist = await this.extractColorHistogram(itemPath);
      if (hist) histograms.push(hist);
    }

    if (histograms.length < 2) {
      return { score: 0, analysis: 'Insufficient data' };
    }

    // Calculate average pairwise similarity
    let totalSimilarity = 0;
    let comparisons = 0;

    for (let i = 0; i < histograms.length; i++) {
      for (let j = i + 1; j < histograms.length; j++) {
        totalSimilarity += this.cosineSimilarity(histograms[i], histograms[j]);
        comparisons++;
      }
    }

    const avgSimilarity = totalSimilarity / comparisons;
    
    // Convert to harmony score (0-100)
    // Sweet spot is moderate similarity (not too similar, not too different)
    let harmonyScore;
    if (avgSimilarity > 0.8) {
      // Too similar - might be boring
      harmonyScore = 70 + (1 - avgSimilarity) * 100;
    } else if (avgSimilarity < 0.3) {
      // Too different - might clash
      harmonyScore = avgSimilarity * 200;
    } else {
      // Good balance
      harmonyScore = 80 + (avgSimilarity - 0.5) * 40;
    }

    let analysis;
    if (harmonyScore >= 80) {
      analysis = 'Excellent color harmony';
    } else if (harmonyScore >= 60) {
      analysis = 'Good color coordination';
    } else if (harmonyScore >= 40) {
      analysis = 'Moderate color harmony';
    } else {
      analysis = 'Colors may clash';
    }

    return {
      score: Math.round(harmonyScore),
      avgSimilarity: avgSimilarity.toFixed(3),
      analysis
    };
  }

  /**
   * Clear the color cache
   */
  clearCache() {
    this.colorCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      size: this.colorCache.size,
      items: Array.from(this.colorCache.keys())
    };
  }
}

module.exports = ColorSimilarityEngine;
