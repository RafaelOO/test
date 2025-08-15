import 'reflect-metadata';
export declare class MockUser {
    id: string;
    cognitoSub: string;
    email: string;
    name: string;
    picture: string;
    role: string;
    plan: string;
    createdAt: Date;
    updatedAt: Date;
    lastLogin: Date;
    sessions: never[];
    auditLogs: never[];
    hasRole(role: string): boolean;
    isAdmin(): boolean;
    hasPremiumFeatures(): boolean;
    getMonthlyStampLimit(): 10 | null;
    updateLastLogin(): void;
    toPublicJSON(): {
        id: string;
        email: string;
        name: string;
        picture: string;
        role: string;
        plan: string;
        createdAt: Date;
        lastLogin: Date;
    };
}
export declare class MockUserSession {
    id: string;
    userId: string;
    accessTokenJti: string;
    refreshTokenHash: string;
    expiresAt: Date;
    ipAddress: string;
    userAgent: string;
    createdAt: Date;
    metadata: {
        device: string;
        location: string;
    };
    user: MockUser;
    isExpired(): boolean;
    isValid(): boolean;
    getBrowserName(): "Unknown" | "Chrome" | "Firefox" | "Safari" | "Edge" | "Opera";
    getOperatingSystem(): "Unknown" | "Windows" | "macOS" | "Linux" | "Android" | "iOS";
    isMobile(): boolean;
    getSessionDuration(): number;
    toPublicJSON(): {
        id: string;
        expiresAt: Date;
        ipAddress: string;
        createdAt: Date;
        metadata: {
            browser: string;
            os: string;
            mobile: boolean;
            duration: number;
        };
    };
    static createMetadata(req: any): {
        acceptLanguage: any;
        acceptEncoding: any;
        connection: any;
        referer: any;
        origin: any;
    };
    validate(): void;
}
export declare class MockAuditLog {
    id: string;
    userId: string;
    action: string;
    resource: string;
    resourceId: string;
    details: {
        loginMethod: string;
        success: boolean;
    };
    ipAddress: string;
    userAgent: string;
    createdAt: Date;
    metadata: {
        environment: string;
    };
    user: MockUser;
    isSecurityEvent(): boolean;
    isAuthEvent(): boolean;
    getDescription(): string;
    static createFromRequest(action: string, req: any, userId?: string, resource?: string, resourceId?: string, details?: any): {
        action: string;
        userId: string | undefined;
        resource: string | undefined;
        resourceId: string | undefined;
        details: any;
        ipAddress: any;
        userAgent: any;
        metadata: {
            method: any;
            url: any;
            headers: {
                origin: any;
                referer: any;
                acceptLanguage: any;
            };
            timestamp: string;
        };
    };
    static createSecurityAlert(userId: string | undefined, alertType: string, details: any, ipAddress?: string, userAgent?: string): {
        action: string;
        userId: string | undefined;
        resource: string;
        details: any;
        ipAddress: string | undefined;
        userAgent: string | undefined;
    };
    static createSystemError(error: Error, context?: any, userId?: string): {
        action: string;
        userId: string | undefined;
        resource: string;
        details: {
            error: {
                name: string;
                message: string;
                stack: string | undefined;
            };
            context: any;
            timestamp: string;
        };
    };
    validate(): void;
}
//# sourceMappingURL=jest.setup.d.ts.map