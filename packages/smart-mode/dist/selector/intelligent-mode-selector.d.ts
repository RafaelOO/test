/**
 * Intelligent Mode Selector
 * Automatically selects optimal operating mode based on context
 */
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
export declare class UserPreferenceTracker {
    private preferences;
    recordSelection(userId: string, mode: string, context: SelectionContext): void;
    getPreferredMode(userId: string, context: SelectionContext): string | null;
    private createNewPreference;
    getUserPreference(userId: string): UserPreference | null;
}
export declare class ModeSelectionAnalytics {
    private metrics;
    recordSelection(selection: ModeSelection, outcome: SelectionOutcome): void;
    getOptimizationReport(): OptimizationReport;
    private calculateAverageSavings;
    private calculateModeEfficiency;
    private generateRecommendations;
}
export declare class IntelligentModeSelector {
    private userHistory;
    private modeStatistics;
    private preferenceTracker;
    private analytics;
    private config;
    constructor();
    /**
     * Get dynamic batch threshold based on network fees
     */
    private getDynamicBatchThreshold;
    /**
     * Calculate optimal batch size and savings
     */
    private calculateOptimalBatchSize;
    /**
     * Get base transaction size for fee calculations
     */
    private getBaseTxSize;
    /**
     * Select optimal mode based on context
     */
    selectMode(context: SelectionContext): ModeSelection;
    /**
     * Enhanced mode selection with comprehensive scoring (refactored from original selectMode)
     */
    private selectModeWithScoring;
    /**
     * Legacy method for backward compatibility
     */
    selectModeAsync(context: SelectionContext): Promise<ModeDecision>;
    /**
     * Get analytics and optimization insights
     */
    getAnalytics(): OptimizationReport;
    /**
     * Record selection outcome for learning
     */
    recordSelectionOutcome(selection: ModeSelection, outcome: SelectionOutcome): void;
    /**
     * Enable/disable A/B testing
     */
    setABTestingEnabled(enabled: boolean): void;
    /**
     * Configure batch optimization parameters
     */
    configureBatching(options: {
        maxBatchSize?: number;
        baseTxSize?: number;
    }): void;
    /**
     * Extract features from context (enhanced)
     */
    private extractFeatures;
    /**
     * Categorize total size for better decision making
     */
    private categorizeTotalSize;
    /**
     * Categorize network fees for decision making
     */
    private categorizeNetworkFees;
    /**
     * Assess batch processing viability
     */
    private assessBatchViability;
    /**
     * Get historical mode preference based on success rates
     */
    private getHistoricalModePreference;
    /**
     * Learn from outcome (enhanced)
     */
    learnFromOutcome(context: SelectionContext, selectedMode: string, outcome: {
        success: boolean;
        userSatisfaction?: number;
        actualCost?: number;
        completionTime?: number;
    }): Promise<void>;
    /**
     * Get user ID from context (enhanced)
     */
    private getUserId;
    /**
     * Get mode recommendation with explanation (enhanced)
     */
    getRecommendation(context: SelectionContext): Promise<{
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
    }>;
    /**
     * Reset learning data (for testing)
     */
    reset(): void;
    /**
     * Export user preferences for backup/restore
     */
    exportUserPreferences(): {
        [userId: string]: UserPreference;
    };
    /**
     * Import user preferences from backup
     */
    importUserPreferences(preferences: {
        [userId: string]: UserPreference;
    }): void;
    /**
     * Get simulation mode for testing optimizations
     */
    simulateMode(context: SelectionContext, iterations?: number): {
        modeDistribution: Record<string, number>;
        avgConfidence: number;
        consistencyScore: number;
    };
}
//# sourceMappingURL=intelligent-mode-selector.d.ts.map