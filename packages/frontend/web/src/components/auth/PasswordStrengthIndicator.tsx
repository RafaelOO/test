import React from 'react';
import './PasswordStrengthIndicator.css';

interface PasswordStrengthIndicatorProps {
  password: string;
  className?: string;
}

interface PasswordStrength {
  score: number; // 0-4
  label: string;
  color: string;
  feedback: string[];
}

export const PasswordStrengthIndicator: React.FC<PasswordStrengthIndicatorProps> = ({
  password,
  className = ''
}) => {
  const calculateStrength = (password: string): PasswordStrength => {
    let score = 0;
    const feedback: string[] = [];

    if (password.length === 0) {
      return {
        score: 0,
        label: 'No password',
        color: '#ccc',
        feedback: []
      };
    }

    // Length check
    if (password.length >= 8) {
      score += 1;
    } else {
      feedback.push('Use at least 8 characters');
    }

    // Character diversity checks
    if (/[a-z]/.test(password)) score += 1;
    else feedback.push('Include lowercase letters');

    if (/[A-Z]/.test(password)) score += 1;
    else feedback.push('Include uppercase letters');

    if (/\d/.test(password)) score += 1;
    else feedback.push('Include numbers');

    if (/[^a-zA-Z\d]/.test(password)) score += 1;
    else feedback.push('Include special characters');

    // Bonus points
    if (password.length >= 12) score += 1;
    if (/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d])/.test(password)) score += 1;

    // Cap at 4
    score = Math.min(score, 4);

    const labels = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong'];
    const colors = ['#dc3545', '#fd7e14', '#ffc107', '#198754', '#198754'];

    return {
      score,
      label: labels[score] || 'Very Weak',
      color: colors[score] || '#dc3545',
      feedback: score < 4 ? feedback : []
    };
  };

  const strength = calculateStrength(password);

  if (!password) return null;

  return (
    <div className={`password-strength ${className}`}>
      <div className="password-strength__bar">
        <div 
          className="password-strength__fill"
          style={{ 
            width: `${(strength.score / 4) * 100}%`,
            backgroundColor: strength.color 
          }}
        />
      </div>
      <div className="password-strength__info">
        <span 
          className="password-strength__label"
          style={{ color: strength.color }}
        >
          {strength.label}
        </span>
        {strength.feedback.length > 0 && (
          <div className="password-strength__feedback">
            <ul>
              {strength.feedback.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default PasswordStrengthIndicator;