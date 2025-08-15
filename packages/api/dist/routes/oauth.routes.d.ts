/**
 * OAuth Routes
 * Universal Stamps Protocol - Social Authentication Routes
 *
 * Express routes for OAuth 2.0 authentication flow
 */
import { Router, Request } from 'express';
import { OAuthProvider } from '../services/auth/oauth.service';
export interface OAuthRequest extends Request {
    query: {
        code?: string;
        state?: string;
        error?: string;
        error_description?: string;
    };
}
export interface OAuthAuthRequest extends Request {
    query: {
        returnUrl?: string;
    };
}
export interface OAuthCallbackResponse {
    success: boolean;
    user?: {
        id: string;
        email: string;
        name: string;
        provider: OAuthProvider;
    };
    token?: string;
    redirectUrl?: string;
    error?: string;
}
export declare const oauthRoutes: Router;
//# sourceMappingURL=oauth.routes.d.ts.map