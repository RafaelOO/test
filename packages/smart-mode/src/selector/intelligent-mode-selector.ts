/**
 * Intelligent Mode Selector
 * Automatically selects optimal operating mode based on context
 */

// Local enum for testing - should be imported from @usp/core
enum OperatingMode {
  SIMPLE = 0x01,
  EFFICIENT = 0x02,
  ADVANCED = 0x03
}

export interface SelectionContext {
  userId?: string;
  user: {
    mintCount: number;
    lastActivity?: Date;
    preferredMode?: string;
    successRate?: number;
  };
  artworks: Array<{
    size: number;
    type: string;
  }>;
  artworkCount?: number;
  network: {
    congestion: 'low' | 'medium' | 'high';
    feeRate: number;
  };
  requirements: {
    privacyNeeded: boolean;
    urgency: 'low' | 'medium' | 'high';
    budget?: number;
  };
}

export interface ModeDecision {
  mode: 'SIMPLE' | 'EFFICIENT' | 'ADVANCED';
  confidence: number;
  reasoning: string[];
  alternativeModes?: Array<{
    mode: string;
    confidence: number;
  }>;
  context?: SelectionContext;
}

export interface ModeSelection {
  mode: string;
  confidence: number;
  reasoning: string[];
  context: SelectionContext;
  batchInfo?: {
    optimalSize: number;
    estimatedSavings: number;
  };
}

export interface UserPreference {
  modeWeights: Record<string, number>;
  highFeePreference?: string;
  lastUpdated: number;
  totalSelections: number;
}

export interface SelectionMetrics {
  timestamp: number;
  mode: string;
  feeRate: number;
  artworkCount: number;
  actualCost?: number;
  processingTime?: number;
  success: boolean;
}

export interface OptimizationReport {
  totalTransactions: number;
  averageSavings: number;
  modeEfficiency: Record<string, number>;
  recommendations: string[];
}

export interface SelectionOutcome {
  totalFees: number;
  duration: number;
  success: boolean;
}

export class UserPreferenceTracker {
  private preferences: Map<string, UserPreference> = new Map();
  
  recordSelection(userId: string, mode: string, context: SelectionContext): void {
    const pref = this.preferences.get(userId) || this.createNewPreference();
    
    // Update preference weights based on selection
    pref.modeWeights[mode] = (pref.modeWeights[mode] || 0) + 1;
    pref.totalSelections++;
    pref.lastUpdated = Date.now();
    
    // Track context patterns
    if (context.network.feeRate > 30) {
      pref.highFeePreference = mode;
    }
    
    this.preferences.set(userId, pref);
  }
  
  getPreferredMode(userId: string, context: SelectionContext): string | null {
    const pref = this.preferences.get(userId);
    if (!pref || pref.totalSelections < 3) return null;
    
    // Return mode based on learned preferences and current context
    if (context.network.feeRate > 30 && pref.highFeePreference) {
      return pref.highFeePreference;
    }
    
    // Return most frequently selected mode
    return Object.entries(pref.modeWeights)
      .sort(([,a], [,b]) => b - a)[0]?.[0] || null;
  }
  
  private createNewPreference(): UserPreference {
    return {
      modeWeights: {},
      lastUpdated: Date.now(),
      totalSelections: 0
    };
  }
  
  getUserPreference(userId: string): UserPreference | null {
    return this.preferences.get(userId) || null;
  }
}

export class ModeSelectionAnalytics {
  private metrics: SelectionMetrics[] = [];
  
  recordSelection(selection: ModeSelection, outcome: SelectionOutcome): void {
    this.metrics.push({
      timestamp: Date.now(),
      mode: selection.mode,
      feeRate: selection.context.network.feeRate,
      artworkCount: selection.context.artworks.length,
      actualCost: outcome.totalFees,
      processingTime: outcome.duration,
      success: outcome.success
    });
  }
  
  getOptimizationReport(): OptimizationReport {
    const totalTransactions = this.metrics.length;
    const avgSavings = this.calculateAverageSavings();
    const modeEfficiency = this.calculateModeEfficiency();
    const recommendations = this.generateRecommendations();
    
    return {
      totalTransactions,
      averageSavings: avgSavings,
      modeEfficiency,
      recommendations
    };
  }
  
  private calculateAverageSavings(): number {
    const efficientModes = this.metrics.filter(m => m.mode === 'EFFICIENT');
    if (efficientModes.length === 0) return 0;
    
    const totalSavings = efficientModes.reduce((sum, m) => {
      const individualCost = m.artworkCount * 5000; // 5000 sats per individual tx
      const batchCost = m.actualCost || 0;
      return sum + (individualCost - batchCost);
    }, 0);
    
    return totalSavings / efficientModes.length;
  }
  
  private calculateModeEfficiency(): Record<string, number> {
    const modes = ['SIMPLE', 'EFFICIENT', 'ADVANCED'];
    const efficiency: Record<string, number> = {};
    
    modes.forEach(mode => {
      const modeMetrics = this.metrics.filter(m => m.mode === mode);
      if (modeMetrics.length === 0) {
        efficiency[mode] = 0;
        return;
      }
      
      const successRate = modeMetrics.filter(m => m.success).length / modeMetrics.length;
      const avgCost = modeMetrics.reduce((sum, m) => sum + (m.actualCost || 0), 0) / modeMetrics.length;
      
      // Efficiency score: success rate weighted by cost efficiency
      efficiency[mode] = successRate * (1000 / (avgCost + 1));
    });
    
    return efficiency;
  }
  
  private generateRecommendations(): string[] {
    const recommendations: string[] = [];
    
    // Calculate average savings directly to avoid circular dependency
    const avgSavings = this.calculateAverageSavings();
    const modeEfficiency = this.calculateModeEfficiency();
    
    if (avgSavings > 1000) {
      recommendations.push('EFFICIENT mode is providing significant cost savings');
    }
    
    if (modeEfficiency.EFFICIENT > modeEfficiency.SIMPLE) {
      recommendations.push('Consider promoting EFFICIENT mode for multi-artwork uploads');
    }
    
    return recommendations;
  }
}

export class IntelligentModeSelector {
  private userHistory: Map<string, any[]> = new Map();
  private modeStatistics: Map<string, { success: number; total: number }> = new Map();
  private preferenceTracker: UserPreferenceTracker = new UserPreferenceTracker();
  private analytics: ModeSelectionAnalytics = new ModeSelectionAnalytics();
  private config = {
    baseTxSize: 250, // Base transaction size in bytes
    maxBatchSize: 10,
    enableABTesting: false
  };
  
  constructor() {
    // Initialize mode statistics
    this.modeStatistics.set('SIMPLE', { success: 0, total: 0 });
    this.modeStatistics.set('EFFICIENT', { success: 0, total: 0 });
    this.modeStatistics.set('ADVANCED', { success: 0, total: 0 });
  }

  /**
   * Get dynamic batch threshold based on network fees
   */
  private getDynamicBatchThreshold(context: SelectionContext): number {
    const feeRate = context.network.feeRate;
    
    // Higher fees = lower threshold for batching
    if (feeRate > 50) return 2;  // High fees: batch even 2 artworks
    if (feeRate > 20) return 3;  // Medium fees: batch 3+
    if (feeRate > 10) return 4;  // Normal fees: batch 4+
    return 5;  // Low fees: batch 5+
  }
  
  /**
   * Calculate optimal batch size and savings
   */
  private calculateOptimalBatchSize(
    artworkCount: number,
    feeRate: number,
    avgArtworkSize: number
  ): { optimalSize: number; savings: number } {
    // Calculate cost of individual transactions
    const individualCost = artworkCount * (this.config.baseTxSize + avgArtworkSize) * feeRate;
    
    // Calculate cost of batched transaction
    const batchedCost = (this.config.baseTxSize + (artworkCount * avgArtworkSize)) * feeRate;
    
    // Calculate savings
    const savings = individualCost - batchedCost;
    
    // Determine optimal batch size based on diminishing returns
    let optimalSize = artworkCount;
    if (artworkCount > this.config.maxBatchSize) {
      // Split large batches to avoid tx size limits
      optimalSize = Math.ceil(artworkCount / Math.ceil(artworkCount / this.config.maxBatchSize));
    }
    
    return { optimalSize, savings };
  }
  
  /**
   * Get base transaction size for fee calculations
   */
  private getBaseTxSize(): number {
    return this.config.baseTxSize;
  }
  
  /**
   * Select optimal mode based on context
   */
  public selectMode(context: SelectionContext): ModeSelection {
    const features = this.extractFeatures(context);
    const scores = { SIMPLE: 0, EFFICIENT: 0, ADVANCED: 0 };
    const reasoning: string[] = [];
    
    // Check user preferences first
    const userId = context.userId || this.getUserId(context);
    const preferredMode = this.preferenceTracker.getPreferredMode(userId, context);
    
    if (preferredMode && ['SIMPLE', 'EFFICIENT', 'ADVANCED'].includes(preferredMode)) {
      scores[preferredMode as keyof typeof scores] += 0.3;
      reasoning.push(`User preference for ${preferredMode} mode based on history`);
    }
    
    // Dynamic batch threshold
    const artworkCount = context.artworkCount || context.artworks.length;
    const batchThreshold = this.getDynamicBatchThreshold(context);
    
    if (artworkCount >= batchThreshold) {
      const { optimalSize, savings } = this.calculateOptimalBatchSize(
        artworkCount,
        context.network.feeRate,
        features.averageSize
      );
      
      scores.EFFICIENT += 0.8;
      reasoning.push(
        `Batch recommended: ${artworkCount} artworks, ` +
        `optimal batch size: ${optimalSize}, ` +
        `estimated savings: ${Math.round(savings)} sats`
      );
    }
    
    // Continue with existing logic...
    return this.selectModeWithScoring(context, features, scores, reasoning);
  }
  
  /**
   * Enhanced mode selection with comprehensive scoring (refactored from original selectMode)
   */
  private selectModeWithScoring(
    context: SelectionContext,
    features: any,
    scores: { SIMPLE: number; EFFICIENT: number; ADVANCED: number },
    reasoning: string[]
  ): ModeSelection {
    // Check for user preference override (legacy support)
    if (context.user.preferredMode) {
      reasoning.push(`User preference override: ${context.user.preferredMode}`);
      return {
        mode: context.user.preferredMode as 'SIMPLE' | 'EFFICIENT' | 'ADVANCED',
        confidence: 1.0,
        reasoning,
        context
      };
    }
    
    // New user heuristic
    if (features.isNewUser) {
      scores.SIMPLE += 0.5;
      reasoning.push('New user detected - favoring SIMPLE mode');
    }
    
    // Fee-based scoring enhancements
    const feeRate = context.network.feeRate;
    if (feeRate > 30) {
      scores.EFFICIENT += 0.4;
      reasoning.push(`High network fees (${feeRate} sat/vB) - batch mode recommended for savings`);
    }
    
    // Multiple artworks heuristic (enhanced)
    if (features.artworkCount > 1) {
      const batchMultiplier = Math.min(features.artworkCount / 5, 1.0); // Scale with artwork count
      scores.EFFICIENT += 0.7 * batchMultiplier;
      reasoning.push(`Multiple artworks (${features.artworkCount}) - batch efficiency: ${Math.round(batchMultiplier * 100)}%`);
    }
    
    // Large data size heuristic (enhanced)
    if (features.totalSize > 50000) {
      const sizeMultiplier = Math.min(features.totalSize / 100000, 1.0);
      scores.EFFICIENT += 0.3 * sizeMultiplier;
      reasoning.push(`Large data size (${Math.round(features.totalSize/1024)}KB) - batch optimization beneficial`);
    }
    
    // Privacy requirement
    if (features.privacyRequired) {
      scores.ADVANCED += 0.8;
      reasoning.push('Privacy required - favoring ADVANCED mode');
    }
    
    // Network congestion consideration (enhanced)
    if (features.networkCongestion === 'high') {
      scores.EFFICIENT += 0.3; // Increased from 0.2
      reasoning.push('High network congestion - batch processing reduces network load');
    }
    
    // User experience consideration
    if (features.userExperience > 10) {
      scores.ADVANCED += 0.1;
      scores.EFFICIENT += 0.1;
      reasoning.push('Experienced user - advanced features available');
    }
    
    // Enhanced budget constraint with fee calculations
    if (context.requirements.budget && features.artworkCount > 1) {
      const { optimalSize, savings } = this.calculateOptimalBatchSize(
        features.artworkCount,
        feeRate,
        features.averageSize
      );
      
      const estimatedCostSimple = features.artworkCount * feeRate * (this.config.baseTxSize + features.averageSize);
      const estimatedCostEfficient = savings > 0 ? estimatedCostSimple - savings : estimatedCostSimple;
      
      if (estimatedCostSimple > context.requirements.budget && savings > 0) {
        scores.EFFICIENT += 0.6; // Increased from 0.5
        reasoning.push(`Budget optimization: save ~${Math.round(savings)} sats with batch mode`);
      }
    }
    
    // Historical success rate
    const historicalBoost = this.getHistoricalModePreference();
    Object.keys(historicalBoost).forEach(mode => {
      scores[mode as keyof typeof scores] += historicalBoost[mode];
    });
    
    // Normalize scores
    const totalScore = Object.values(scores).reduce((a, b) => a + b, 0) || 1;
    Object.keys(scores).forEach(mode => {
      scores[mode as keyof typeof scores] /= totalScore;
    });
    
    // Select mode with highest score
    const selectedMode = Object.entries(scores).reduce((a, b) => 
      a[1] > b[1] ? a : b
    )[0] as 'SIMPLE' | 'EFFICIENT' | 'ADVANCED';
    
    const confidence = scores[selectedMode];
    
    // Get alternative modes
    const alternativeModes = Object.entries(scores)
      .filter(([mode]) => mode !== selectedMode)
      .map(([mode, score]) => ({
        mode,
        confidence: score
      }))
      .sort((a, b) => b.confidence - a.confidence);
    
    // Calculate batch info if EFFICIENT mode is selected
    let batchInfo;
    if (selectedMode === 'EFFICIENT' && features.artworkCount > 1) {
      const { optimalSize, savings } = this.calculateOptimalBatchSize(
        features.artworkCount,
        context.network.feeRate,
        features.averageSize
      );
      batchInfo = { optimalSize, estimatedSavings: savings };
    }
    
    const selection: ModeSelection = {
      mode: selectedMode,
      confidence,
      reasoning,
      context,
      batchInfo
    };
    
    // Record selection for learning
    const userId = context.userId || this.getUserId(context);
    this.preferenceTracker.recordSelection(userId, selectedMode, context);
    
    return selection;
  }
  
  /**
   * Legacy method for backward compatibility
   */
  async selectModeAsync(context: SelectionContext): Promise<ModeDecision> {
    const selection = this.selectMode(context);
    return {
      mode: selection.mode as 'SIMPLE' | 'EFFICIENT' | 'ADVANCED',
      confidence: selection.confidence,
      reasoning: selection.reasoning,
      alternativeModes: Object.entries({ SIMPLE: 0, EFFICIENT: 0, ADVANCED: 0 })
        .filter(([mode]) => mode !== selection.mode)
        .map(([mode, score]) => ({ mode, confidence: score }))
    };
  }
  
  /**
   * Get analytics and optimization insights
   */
  getAnalytics(): OptimizationReport {
    return this.analytics.getOptimizationReport();
  }
  
  /**
   * Record selection outcome for learning
   */
  recordSelectionOutcome(selection: ModeSelection, outcome: SelectionOutcome): void {
    this.analytics.recordSelection(selection, outcome);
    
    // Also update legacy statistics
    const stats = this.modeStatistics.get(selection.mode);
    if (stats) {
      stats.total++;
      if (outcome.success) {
        stats.success++;
      }
    }
  }
  
  /**
   * Enable/disable A/B testing
   */
  setABTestingEnabled(enabled: boolean): void {
    this.config.enableABTesting = enabled;
  }
  
  /**
   * Configure batch optimization parameters
   */
  configureBatching(options: { maxBatchSize?: number; baseTxSize?: number }): void {
    if (options.maxBatchSize !== undefined) {
      this.config.maxBatchSize = options.maxBatchSize;
    }
    if (options.baseTxSize !== undefined) {
      this.config.baseTxSize = options.baseTxSize;
    }
  }

  /**
   * Extract features from context (enhanced)
   */
  private extractFeatures(context: SelectionContext) {
    const artworkCount = context.artworkCount || context.artworks.length;
    const totalSize = context.artworks.reduce((sum, a) => sum + a.size, 0);
    const averageSize = artworkCount > 0 ? totalSize / artworkCount : 0;
    
    return {
      userExperience: context.user.mintCount || 0,
      isNewUser: (context.user.mintCount || 0) < 3,
      artworkCount,
      totalSize,
      averageSize,
      avgSize: averageSize, // Alias for compatibility
      privacyRequired: context.requirements.privacyNeeded,
      networkCongestion: context.network.congestion,
      feeRate: context.network.feeRate,
      urgency: context.requirements.urgency,
      // Enhanced features
      sizeCategory: this.categorizeTotalSize(totalSize),
      feeCategory: this.categorizeNetworkFees(context.network.feeRate),
      batchViability: this.assessBatchViability(artworkCount, context.network.feeRate)
    };
  }
  
  /**
   * Categorize total size for better decision making
   */
  private categorizeTotalSize(totalSize: number): 'small' | 'medium' | 'large' | 'xlarge' {
    if (totalSize < 10000) return 'small';
    if (totalSize < 50000) return 'medium';
    if (totalSize < 100000) return 'large';
    return 'xlarge';
  }
  
  /**
   * Categorize network fees for decision making
   */
  private categorizeNetworkFees(feeRate: number): 'low' | 'medium' | 'high' | 'extreme' {
    if (feeRate < 10) return 'low';
    if (feeRate < 20) return 'medium';
    if (feeRate < 50) return 'high';
    return 'extreme';
  }
  
  /**
   * Assess batch processing viability
   */
  private assessBatchViability(artworkCount: number, feeRate: number): number {
    if (artworkCount < 2) return 0;
    
    // Higher fee rates increase batch viability
    const feeMultiplier = Math.min(feeRate / 10, 3);
    const countMultiplier = Math.min(artworkCount / 5, 2);
    
    return Math.min(feeMultiplier * countMultiplier, 1);
  }

  /**
   * Get historical mode preference based on success rates
   */
  private getHistoricalModePreference(): Record<string, number> {
    const preferences: Record<string, number> = {};
    
    this.modeStatistics.forEach((stats, mode) => {
      if (stats.total > 0) {
        const successRate = stats.success / stats.total;
        preferences[mode] = successRate * 0.2; // Weight historical success
      } else {
        preferences[mode] = 0;
      }
    });
    
    return preferences;
  }

  /**
   * Learn from outcome (enhanced)
   */
  async learnFromOutcome(
    context: SelectionContext,
    selectedMode: string,
    outcome: {
      success: boolean;
      userSatisfaction?: number;
      actualCost?: number;
      completionTime?: number;
    }
  ): Promise<void> {
    // Update statistics
    const stats = this.modeStatistics.get(selectedMode);
    if (stats) {
      stats.total++;
      if (outcome.success) {
        stats.success++;
      }
    }
    
    // Record for analytics
    const selection: ModeSelection = {
      mode: selectedMode,
      confidence: 1.0, // We don't have the original confidence here
      reasoning: [],
      context
    };
    
    const selectionOutcome: SelectionOutcome = {
      totalFees: outcome.actualCost || 0,
      duration: outcome.completionTime || 0,
      success: outcome.success
    };
    
    this.recordSelectionOutcome(selection, selectionOutcome);
    
    // Store in user history
    const userId = this.getUserId(context);
    if (!this.userHistory.has(userId)) {
      this.userHistory.set(userId, []);
    }
    
    this.userHistory.get(userId)?.push({
      timestamp: Date.now(),
      mode: selectedMode,
      features: this.extractFeatures(context),
      outcome
    });
    
    // Trim history to last 100 entries per user
    const history = this.userHistory.get(userId);
    if (history && history.length > 100) {
      this.userHistory.set(userId, history.slice(-100));
    }
  }

  /**
   * Get user ID from context (enhanced)
   */
  private getUserId(context: SelectionContext): string {
    // Use provided userId if available, otherwise create a composite identifier
    if (context.userId) {
      return context.userId;
    }
    
    // Fallback to composite identifier for backward compatibility
    return `user_${context.user.mintCount}_${context.user.successRate || 0}_${context.user.lastActivity?.getTime() || 0}`;
  }

  /**
   * Get mode recommendation with explanation (enhanced)
   */
  async getRecommendation(context: SelectionContext): Promise<{
    primary: ModeDecision;
    explanation: string;
    costEstimate: {
      SIMPLE: number;
      EFFICIENT: number;
      ADVANCED: number;
    };
    batchAnalysis?: {
      optimalBatchSize: number;
      estimatedSavings: number;
      savingsPercentage: number;
    };
  }> {
    const selection = this.selectMode(context);
    const decision = await this.selectModeAsync(context);
    
    const artworkCount = context.artworkCount || context.artworks.length;
    const features = this.extractFeatures(context);
    const feeRate = context.network.feeRate;
    
    // Enhanced cost estimates with fee-based calculations
    const baseCostPerArtwork = feeRate * (this.config.baseTxSize + features.averageSize);
    const costEstimate = {
      SIMPLE: artworkCount * baseCostPerArtwork,
      EFFICIENT: artworkCount > 1 ? baseCostPerArtwork + (artworkCount * features.averageSize * feeRate * 0.1) : artworkCount * baseCostPerArtwork,
      ADVANCED: artworkCount * baseCostPerArtwork * 1.2 // 20% premium for advanced features
    };
    
    // Batch analysis for EFFICIENT mode
    let batchAnalysis;
    if (artworkCount > 1) {
      const { optimalSize, savings } = this.calculateOptimalBatchSize(
        artworkCount,
        feeRate,
        features.averageSize
      );
      
      const savingsPercentage = costEstimate.SIMPLE > 0 ? (savings / costEstimate.SIMPLE) * 100 : 0;
      
      batchAnalysis = {
        optimalBatchSize: optimalSize,
        estimatedSavings: savings,
        savingsPercentage: Math.round(savingsPercentage * 100) / 100
      };
    }
    
    // Enhanced explanation with fee context
    let explanation = `Based on current network conditions (${feeRate} sat/vB) and your ${artworkCount} artwork${artworkCount > 1 ? 's' : ''}, ${decision.mode} mode is recommended. `;
    
    if (decision.mode === 'SIMPLE') {
      explanation += 'This provides the easiest upload experience with straightforward verification.';
      if (feeRate > 20) {
        explanation += ` Note: Current high network fees may make individual transactions expensive.`;
      }
    } else if (decision.mode === 'EFFICIENT') {
      const savings = batchAnalysis ? Math.round(batchAnalysis.estimatedSavings) : 0;
      const percentage = batchAnalysis ? Math.round(batchAnalysis.savingsPercentage) : 0;
      explanation += `This will save you approximately ${savings} sats (${percentage}%) compared to individual uploads.`;
      if (batchAnalysis && batchAnalysis.optimalBatchSize < artworkCount) {
        explanation += ` Consider splitting into batches of ${batchAnalysis.optimalBatchSize} for optimal efficiency.`;
      }
    } else {
      explanation += 'This provides advanced features including privacy controls and custom metadata.';
      if (feeRate > 30) {
        explanation += ` Advanced features add ~20% to transaction costs but provide enhanced privacy.`;
      }
    }
    
    return {
      primary: decision,
      explanation,
      costEstimate,
      batchAnalysis
    };
  }

  /**
   * Reset learning data (for testing)
   */
  reset(): void {
    this.userHistory.clear();
    this.modeStatistics.forEach(stats => {
      stats.success = 0;
      stats.total = 0;
    });
    // Reset new components
    this.preferenceTracker = new UserPreferenceTracker();
    this.analytics = new ModeSelectionAnalytics();
  }
  
  /**
   * Export user preferences for backup/restore
   */
  exportUserPreferences(): { [userId: string]: UserPreference } {
    const preferences: { [userId: string]: UserPreference } = {};
    // This would need to be implemented in UserPreferenceTracker
    return preferences;
  }
  
  /**
   * Import user preferences from backup
   */
  importUserPreferences(preferences: { [userId: string]: UserPreference }): void {
    // This would need to be implemented in UserPreferenceTracker
  }
  
  /**
   * Get simulation mode for testing optimizations
   */
  simulateMode(context: SelectionContext, iterations: number = 100): {
    modeDistribution: Record<string, number>;
    avgConfidence: number;
    consistencyScore: number;
  } {
    const results: string[] = [];
    const confidences: number[] = [];
    
    for (let i = 0; i < iterations; i++) {
      // Add slight variations to simulate real-world variability
      const testContext = {
        ...context,
        network: {
          ...context.network,
          feeRate: context.network.feeRate + (Math.random() - 0.5) * 2
        }
      };
      
      const selection = this.selectMode(testContext);
      results.push(selection.mode);
      confidences.push(selection.confidence);
    }
    
    // Calculate distribution
    const modeDistribution: Record<string, number> = {};
    results.forEach(mode => {
      modeDistribution[mode] = (modeDistribution[mode] || 0) + 1;
    });
    
    // Normalize to percentages
    Object.keys(modeDistribution).forEach(mode => {
      modeDistribution[mode] = (modeDistribution[mode] / iterations) * 100;
    });
    
    // Calculate consistency (how often the same mode is selected)
    const mostCommonMode = Object.entries(modeDistribution)
      .reduce((a, b) => a[1] > b[1] ? a : b)[0];
    const consistencyScore = modeDistribution[mostCommonMode] || 0;
    
    const avgConfidence = confidences.reduce((a, b) => a + b, 0) / confidences.length;
    
    return {
      modeDistribution,
      avgConfidence: Math.round(avgConfidence * 100) / 100,
      consistencyScore: Math.round(consistencyScore * 100) / 100
    };
  }
}