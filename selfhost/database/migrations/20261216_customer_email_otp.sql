-- Additive migration for six-digit customer email verification. Keeps all existing customer/order rows.
CREATE TABLE IF NOT EXISTS `auth_email_otps` (
  `user_id` char(36) NOT NULL,
  `otp_hash` char(64) NOT NULL,
  `expires_at` datetime(6) NOT NULL,
  `attempts` smallint unsigned NOT NULL DEFAULT 0,
  `last_sent_at` datetime(6) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `auth_email_otps_user_fk` FOREIGN KEY (`user_id`) REFERENCES `auth_users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;