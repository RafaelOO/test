import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  LoadingSpinner,
  ErrorMessage,
  SuccessMessage,
  PasswordStrengthIndicator
} from './auth';
import './UserProfile.css';

export const UserProfile: React.FC = () => {
  const { user, updateProfile, changePassword, logout, error, clearError, isLoading } = useAuth();
  
  // Profile editing state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileData, setProfileData] = useState({
    name: user?.name || '',
    email: user?.email || ''
  });
  const [profileValidationErrors, setProfileValidationErrors] = useState<Record<string, string>>({});
  
  // Password change state
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [passwordValidationErrors, setPasswordValidationErrors] = useState<Record<string, string>>({});
  
  // Local state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="user-profile-loading">
        <LoadingSpinner size="large" />
        <p>Loading user profile...</p>
      </div>
    );
  }

  // Profile validation
  const validateProfile = (): boolean => {
    const errors: Record<string, string> = {};

    if (!profileData.email) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileData.email)) {
      errors.email = 'Please enter a valid email address';
    }

    setProfileValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Password validation
  const validatePassword = (): boolean => {
    const errors: Record<string, string> = {};

    if (!passwordData.currentPassword) {
      errors.currentPassword = 'Current password is required';
    }

    if (!passwordData.newPassword) {
      errors.newPassword = 'New password is required';
    } else if (passwordData.newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(passwordData.newPassword)) {
      errors.newPassword = 'Password must contain uppercase, lowercase, and numbers';
    }

    if (!passwordData.confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password';
    } else if (passwordData.newPassword !== passwordData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    if (passwordData.currentPassword === passwordData.newPassword) {
      errors.newPassword = 'New password must be different from current password';
    }

    setPasswordValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle profile update
  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateProfile() || isSubmitting) {
      return;
    }

    try {
      setIsSubmitting(true);
      setSuccessMessage(null);
      clearError();
      
      await updateProfile(profileData);
      
      setSuccessMessage('Profile updated successfully');
      setIsEditingProfile(false);
    } catch (err) {
      console.error('Profile update failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle password change
  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validatePassword() || isSubmitting) {
      return;
    }

    try {
      setIsSubmitting(true);
      setSuccessMessage(null);
      clearError();
      
      await changePassword(passwordData.currentPassword, passwordData.newPassword);
      
      setSuccessMessage('Password changed successfully');
      setIsChangingPassword(false);
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
    } catch (err) {
      console.error('Password change failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle logout
  const handleLogout = async () => {
    if (window.confirm('Are you sure you want to sign out?')) {
      try {
        await logout();
      } catch (err) {
        console.error('Logout failed:', err);
      }
    }
  };

  // Handle input changes
  const handleProfileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setProfileData(prev => ({ ...prev, [name]: value }));
    
    if (profileValidationErrors[name]) {
      setProfileValidationErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handlePasswordInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({ ...prev, [name]: value }));
    
    if (passwordValidationErrors[name]) {
      setPasswordValidationErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const isDisabled = isLoading || isSubmitting;

  return (
    <div className="user-profile">
      <div className="user-profile-header">
        <h1>Profile Settings</h1>
        <p>Manage your account information and security settings</p>
      </div>

      {successMessage && (
        <SuccessMessage 
          message={successMessage}
          onClose={() => setSuccessMessage(null)}
        />
      )}

      {error && (
        <ErrorMessage 
          error={error}
          onClose={clearError}
        />
      )}

      {/* User Info Section */}
      <div className="profile-section">
        <div className="section-header">
          <h2>Account Information</h2>
          <button
            className="edit-button"
            onClick={() => setIsEditingProfile(!isEditingProfile)}
            disabled={isDisabled}
          >
            {isEditingProfile ? 'Cancel' : 'Edit'}
          </button>
        </div>

        <div className="user-info">
          <div className="info-item">
            <label>User ID</label>
            <span className="info-value">{user.id}</span>
          </div>
          
          <div className="info-item">
            <label>Account Created</label>
            <span className="info-value">
              {new Date(user.createdAt).toLocaleDateString()}
            </span>
          </div>
          
          <div className="info-item">
            <label>Last Updated</label>
            <span className="info-value">
              {new Date(user.updatedAt).toLocaleDateString()}
            </span>
          </div>
          
          <div className="info-item">
            <label>Role</label>
            <span className={`info-value role-badge role-badge--${user.role}`}>
              {user.role.toUpperCase()}
            </span>
          </div>
          
          <div className="info-item">
            <label>Email Status</label>
            <span className={`info-value status-badge ${user.isEmailVerified ? 'status-verified' : 'status-unverified'}`}>
              {user.isEmailVerified ? 'Verified' : 'Unverified'}
            </span>
          </div>
          
          {user.walletAddress && (
            <div className="info-item">
              <label>Wallet Address</label>
              <span className="info-value wallet-address">
                {user.walletAddress}
              </span>
            </div>
          )}
        </div>

        {isEditingProfile && (
          <form className="profile-edit-form" onSubmit={handleProfileUpdate}>
            <div className="form-group">
              <label htmlFor="name" className="form-label">
                Full Name
              </label>
              <input
                type="text"
                id="name"
                name="name"
                className="form-input"
                value={profileData.name}
                onChange={handleProfileInputChange}
                disabled={isDisabled}
              />
            </div>

            <div className="form-group">
              <label htmlFor="email" className="form-label">
                Email Address
              </label>
              <input
                type="email"
                id="email"
                name="email"
                className={`form-input ${profileValidationErrors.email ? 'form-input--error' : ''}`}
                value={profileData.email}
                onChange={handleProfileInputChange}
                disabled={isDisabled}
                required
              />
              {profileValidationErrors.email && (
                <span className="form-error">{profileValidationErrors.email}</span>
              )}
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="save-button"
                disabled={isDisabled}
              >
                {isSubmitting ? (
                  <>
                    <LoadingSpinner size="small" />
                    Saving...
                  </>
                ) : (
                  'Save Changes'
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Password Change Section */}
      <div className="profile-section">
        <div className="section-header">
          <h2>Password & Security</h2>
          <button
            className="edit-button"
            onClick={() => setIsChangingPassword(!isChangingPassword)}
            disabled={isDisabled}
          >
            {isChangingPassword ? 'Cancel' : 'Change Password'}
          </button>
        </div>

        {isChangingPassword && (
          <form className="password-change-form" onSubmit={handlePasswordChange}>
            <div className="form-group">
              <label htmlFor="currentPassword" className="form-label">
                Current Password
              </label>
              <input
                type="password"
                id="currentPassword"
                name="currentPassword"
                className={`form-input ${passwordValidationErrors.currentPassword ? 'form-input--error' : ''}`}
                value={passwordData.currentPassword}
                onChange={handlePasswordInputChange}
                disabled={isDisabled}
                autoComplete="current-password"
                required
              />
              {passwordValidationErrors.currentPassword && (
                <span className="form-error">{passwordValidationErrors.currentPassword}</span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="newPassword" className="form-label">
                New Password
              </label>
              <input
                type="password"
                id="newPassword"
                name="newPassword"
                className={`form-input ${passwordValidationErrors.newPassword ? 'form-input--error' : ''}`}
                value={passwordData.newPassword}
                onChange={handlePasswordInputChange}
                disabled={isDisabled}
                autoComplete="new-password"
                required
              />
              {passwordValidationErrors.newPassword && (
                <span className="form-error">{passwordValidationErrors.newPassword}</span>
              )}
              <PasswordStrengthIndicator password={passwordData.newPassword} />
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword" className="form-label">
                Confirm New Password
              </label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                className={`form-input ${passwordValidationErrors.confirmPassword ? 'form-input--error' : ''}`}
                value={passwordData.confirmPassword}
                onChange={handlePasswordInputChange}
                disabled={isDisabled}
                autoComplete="new-password"
                required
              />
              {passwordValidationErrors.confirmPassword && (
                <span className="form-error">{passwordValidationErrors.confirmPassword}</span>
              )}
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="save-button"
                disabled={isDisabled}
              >
                {isSubmitting ? (
                  <>
                    <LoadingSpinner size="small" />
                    Changing...
                  </>
                ) : (
                  'Change Password'
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Logout Section */}
      <div className="profile-section profile-section--danger">
        <div className="section-header">
          <h2>Account Actions</h2>
        </div>
        
        <button
          className="logout-button"
          onClick={handleLogout}
          disabled={isDisabled}
        >
          Sign Out
        </button>
      </div>
    </div>
  );
};

export default UserProfile;