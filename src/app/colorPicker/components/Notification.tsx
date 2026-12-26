/**
 * Notification Component
 *
 * Displays toast notifications for user feedback
 * Follows Single Responsibility Principle
 */

import React from 'react';
import { Notification as NotificationType } from '../models/ColorModels';

interface NotificationProps {
  notification: NotificationType | null;
}

export const Notification: React.FC<NotificationProps> = ({ notification }) => {
  if (!notification) return <div role="status" />;

  const bgColor =
    notification.type === 'success'
      ? 'bg-green-100 border-green-400 text-green-800 dark:bg-green-900/30 dark:border-green-600 dark:text-green-300'
      : notification.type === 'error'
      ? 'bg-red-100 border-red-400 text-red-800 dark:bg-red-900/30 dark:border-red-600 dark:text-red-300'
      : 'bg-blue-100 border-blue-400 text-blue-800 dark:bg-blue-900/30 dark:border-blue-600 dark:text-blue-300';

  return (
    <div
      role="status"
      className={`fixed top-4 right-4 left-4 sm:left-auto z-50 border-l-4 p-4 rounded shadow-lg ${bgColor} animate-fade-in-down`}
    >
      <div className="flex items-center gap-2">
        {notification.type === 'success' && (
          <svg
            className="w-5 h-5"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
        )}
        {notification.type === 'error' && (
          <svg
            className="w-5 h-5"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
              clipRule="evenodd"
            />
          </svg>
        )}
        {notification.type === 'info' && (
          <svg
            className="w-5 h-5"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
              clipRule="evenodd"
            />
          </svg>
        )}
        <p className="font-medium">{notification.message}</p>
      </div>
    </div>
  );
};
