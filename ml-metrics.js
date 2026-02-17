/**
 * ML Metrics and Evaluation System
 * Tracks AI model performance, classification accuracy, and API metrics
 */

const fs = require('fs');
const path = require('path');

class MLMetrics {
  constructor(metricsDir) {
    this.metricsDir = metricsDir;
    this.metricsFile = path.join(metricsDir, 'ml-metrics.json');
    this.sessionFile = path.join(metricsDir, 'current-session.json');
    
    if (!fs.existsSync(metricsDir)) {
      fs.mkdirSync(metricsDir, { recursive: true });
    }
    
    this.initializeMetrics();
  }

  initializeMetrics() {
    if (!fs.existsSync(this.metricsFile)) {
      const initialMetrics = {
        totalClassifications: 0,
        totalOutfitGenerations: 0,
        apiCalls: {
          total: 0,
          successful: 0,
          failed: 0,
        },
        performance: {
          avgClassificationTime: 0,
          avgOutfitGenerationTime: 0,
          apiLatencies: [],
        },
        classifications: {
          byCategory: {},
          byWeather: {},
          byFormality: {},
        },
        modelVersions: {},
        errors: [],
        sessions: [],
        createdAt: new Date().toISOString(),
      };
      fs.writeFileSync(this.metricsFile, JSON.stringify(initialMetrics, null, 2));
    }
  }

  loadMetrics() {
    try {
      const data = fs.readFileSync(this.metricsFile, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      console.error('Error loading metrics:', error);
      return null;
    }
  }

  saveMetrics(metrics) {
    try {
      fs.writeFileSync(this.metricsFile, JSON.stringify(metrics, null, 2));
    } catch (error) {
      console.error('Error saving metrics:', error);
    }
  }

  /**
   * Log a classification event
   */
  logClassification(result) {
    const metrics = this.loadMetrics();
    if (!metrics) return;

    metrics.totalClassifications++;
    
    // Track category distribution
    const category = result.category || 'unknown';
    metrics.classifications.byCategory[category] = 
      (metrics.classifications.byCategory[category] || 0) + 1;
    
    // Track weather distribution
    const weather = result.weather || 'unknown';
    metrics.classifications.byWeather[weather] = 
      (metrics.classifications.byWeather[weather] || 0) + 1;
    
    // Track formality distribution
    const formality = result.formality || 'unknown';
    metrics.classifications.byFormality[formality] = 
      (metrics.classifications.byFormality[formality] || 0) + 1;

    // Track model version
    if (result.modelVersion) {
      if (!metrics.modelVersions[result.modelVersion]) {
        metrics.modelVersions[result.modelVersion] = {
          uses: 0,
          firstUsed: new Date().toISOString(),
        };
      }
      metrics.modelVersions[result.modelVersion].uses++;
    }

    // Track timing if available
    if (result.latency) {
      metrics.performance.apiLatencies.push({
        timestamp: new Date().toISOString(),
        latency: result.latency,
        type: 'classification',
      });
      
      // Keep only last 100 latency measurements
      if (metrics.performance.apiLatencies.length > 100) {
        metrics.performance.apiLatencies = metrics.performance.apiLatencies.slice(-100);
      }
      
      // Update average
      const classificationLatencies = metrics.performance.apiLatencies
        .filter(l => l.type === 'classification')
        .map(l => l.latency);
      metrics.performance.avgClassificationTime = 
        classificationLatencies.reduce((a, b) => a + b, 0) / classificationLatencies.length;
    }

    this.saveMetrics(metrics);
  }

  /**
   * Log an outfit generation event
   */
  logOutfitGeneration(result) {
    const metrics = this.loadMetrics();
    if (!metrics) return;

    metrics.totalOutfitGenerations++;

    if (result.success) {
      metrics.apiCalls.successful++;
    } else {
      metrics.apiCalls.failed++;
      
      // Log error details
      if (result.error) {
        metrics.errors.push({
          timestamp: new Date().toISOString(),
          type: 'outfit_generation',
          error: result.error,
          occasion: result.occasion,
          weather: result.weather,
        });
        
        // Keep only last 50 errors
        if (metrics.errors.length > 50) {
          metrics.errors = metrics.errors.slice(-50);
        }
      }
    }

    metrics.apiCalls.total++;

    // Track timing
    if (result.latency) {
      metrics.performance.apiLatencies.push({
        timestamp: new Date().toISOString(),
        latency: result.latency,
        type: 'outfit_generation',
      });
      
      if (metrics.performance.apiLatencies.length > 100) {
        metrics.performance.apiLatencies = metrics.performance.apiLatencies.slice(-100);
      }

      const outfitLatencies = metrics.performance.apiLatencies
        .filter(l => l.type === 'outfit_generation')
        .map(l => l.latency);
      if (outfitLatencies.length > 0) {
        metrics.performance.avgOutfitGenerationTime = 
          outfitLatencies.reduce((a, b) => a + b, 0) / outfitLatencies.length;
      }
    }

    this.saveMetrics(metrics);
  }

  /**
   * Start a new session
   */
  startSession() {
    const session = {
      id: Date.now(),
      startTime: new Date().toISOString(),
      classifications: 0,
      outfitGenerations: 0,
      apiCalls: 0,
    };
    
    fs.writeFileSync(this.sessionFile, JSON.stringify(session, null, 2));
    return session.id;
  }

  /**
   * End current session
   */
  endSession() {
    if (!fs.existsSync(this.sessionFile)) return;

    const session = JSON.parse(fs.readFileSync(this.sessionFile, 'utf-8'));
    session.endTime = new Date().toISOString();
    
    const metrics = this.loadMetrics();
    if (metrics) {
      metrics.sessions.push(session);
      
      // Keep only last 20 sessions
      if (metrics.sessions.length > 20) {
        metrics.sessions = metrics.sessions.slice(-20);
      }
      
      this.saveMetrics(metrics);
    }

    fs.unlinkSync(this.sessionFile);
  }

  /**
   * Get summary statistics
   */
  getSummary() {
    const metrics = this.loadMetrics();
    if (!metrics) return null;

    return {
      totalClassifications: metrics.totalClassifications,
      totalOutfitGenerations: metrics.totalOutfitGenerations,
      successRate: metrics.apiCalls.total > 0 
        ? (metrics.apiCalls.successful / metrics.apiCalls.total * 100).toFixed(2) + '%'
        : '0%',
      avgClassificationTime: metrics.performance.avgClassificationTime 
        ? metrics.performance.avgClassificationTime.toFixed(2) + 'ms'
        : 'N/A',
      avgOutfitGenerationTime: metrics.performance.avgOutfitGenerationTime
        ? metrics.performance.avgOutfitGenerationTime.toFixed(2) + 'ms'
        : 'N/A',
      topCategories: this.getTop(metrics.classifications.byCategory, 3),
      topWeather: this.getTop(metrics.classifications.byWeather, 3),
      topFormality: this.getTop(metrics.classifications.byFormality, 3),
      recentErrors: metrics.errors.slice(-5),
      modelVersions: Object.keys(metrics.modelVersions),
    };
  }

  getTop(obj, n) {
    return Object.entries(obj)
      .sort(([, a], [, b]) => b - a)
      .slice(0, n)
      .map(([key, value]) => ({ name: key, count: value }));
  }

  /**
   * Export metrics for analysis
   */
  exportMetrics(outputPath) {
    const metrics = this.loadMetrics();
    if (!metrics) return false;

    try {
      fs.writeFileSync(outputPath, JSON.stringify(metrics, null, 2));
      return true;
    } catch (error) {
      console.error('Error exporting metrics:', error);
      return false;
    }
  }

  /**
   * Reset all metrics (use with caution!)
   */
  reset() {
    if (fs.existsSync(this.metricsFile)) {
      fs.unlinkSync(this.metricsFile);
    }
    this.initializeMetrics();
  }
}

module.exports = MLMetrics;
