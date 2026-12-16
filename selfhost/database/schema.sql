-- Captain Marine UAE — MySQL 5.7+/MariaDB 10.3+ schema (generated). utf8mb4, UTC timestamps.
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS=0;

CREATE TABLE IF NOT EXISTS `auth_users` (
  `id` char(36) NOT NULL,
  `email` varchar(191) NOT NULL,
  `encrypted_password` varchar(255) NULL,
  `email_confirmed_at` datetime(6) NULL,
  `raw_user_meta_data` json NULL,
  `raw_app_meta_data` json NULL,
  `last_sign_in_at` datetime(6) NULL,
  `recovery_token_hash` varchar(191) NULL,
  `recovery_sent_at` datetime(6) NULL,
  `confirmation_token_hash` varchar(191) NULL,
  `banned_until` datetime(6) NULL,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`), UNIQUE KEY `auth_users_email` (`email`),
  KEY `auth_users_recovery` (`recovery_token_hash`), KEY `auth_users_confirm` (`confirmation_token_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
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
CREATE TABLE IF NOT EXISTS `auth_refresh_tokens` (
  `token_hash` char(64) NOT NULL,
  `user_id` char(36) NOT NULL,
  `session_id` char(36) NOT NULL,
  `revoked` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`token_hash`), KEY `auth_refresh_user` (`user_id`), KEY `auth_refresh_session` (`session_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `storage_objects` (
  `bucket` varchar(64) NOT NULL,
  `name` varchar(191) NOT NULL,
  `mime` varchar(100) NOT NULL,
  `size` int NOT NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`bucket`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_access` (
  `user_id` char(36) NOT NULL,
  `role` mediumtext NOT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `permissions` json NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_activity` (
  `id` char(36) NOT NULL,
  `actor` char(36) NULL,
  `actor_email` mediumtext NOT NULL,
  `action` mediumtext NOT NULL,
  `target` mediumtext NOT NULL,
  `details` json NOT NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_login_names` (
  `user_id` char(36) NOT NULL,
  `username` varchar(191) NOT NULL,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `admin_login_names_username_key` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_notifications` (
  `id` char(36) NOT NULL,
  `section` mediumtext NOT NULL,
  `title` mediumtext NOT NULL,
  `target` mediumtext NOT NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `blocked_contacts` (
  `id` char(36) NOT NULL,
  `kind` varchar(191) NOT NULL,
  `value` varchar(191) NOT NULL,
  `display_value` mediumtext NOT NULL,
  `public_reason` mediumtext NOT NULL,
  `internal_note` mediumtext NOT NULL,
  `expires_at` datetime(6) NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_by` char(36) NULL,
  `created_by_email` mediumtext NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `blocked_contacts_kind_value_key` (`kind`,`value`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `catalog_items` (
  `kind` varchar(191) NOT NULL,
  `id` varchar(191) NOT NULL,
  `data` json NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`kind`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `checkout_orders` (
  `id` char(36) NOT NULL,
  `submission_id` char(36) NOT NULL,
  `order_number` varchar(191) NOT NULL,
  `customer_name` mediumtext NOT NULL,
  `billing` json NOT NULL,
  `shipping_address` json NOT NULL,
  `items` json NOT NULL,
  `shipping_method` mediumtext NOT NULL,
  `shipping_label` mediumtext NOT NULL,
  `payment_method` mediumtext NOT NULL,
  `notes` mediumtext NOT NULL,
  `subtotal` decimal(14,2) NOT NULL,
  `shipping_fee` decimal(14,2) NOT NULL,
  `vat_rate` decimal(14,2) NOT NULL,
  `vat_amount` decimal(14,2) NOT NULL,
  `total` decimal(14,2) NOT NULL,
  `quote_required` tinyint(1) NOT NULL,
  `status` varchar(191) NOT NULL DEFAULT 'pending',
  `notification_status` mediumtext NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `user_id` char(36) NULL,
  `payment_status` mediumtext NOT NULL,
  `internal_notes` mediumtext NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `coupon_code` mediumtext NOT NULL,
  `discount` decimal(14,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `checkout_orders_order_number_key` (`order_number`),
  UNIQUE KEY `checkout_orders_submission_id_key` (`submission_id`),
  KEY `checkout_orders_owner_created` (`user_id`,`created_at`),
  KEY `checkout_orders_status_idx` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `contact_messages` (
  `id` char(36) NOT NULL,
  `name` mediumtext NOT NULL,
  `email` mediumtext NOT NULL,
  `phone` mediumtext NOT NULL,
  `subject` mediumtext NOT NULL,
  `message` mediumtext NOT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `coupons` (
  `id` char(36) NOT NULL,
  `code` varchar(191) NOT NULL,
  `kind` mediumtext NOT NULL,
  `value` decimal(14,2) NOT NULL,
  `min_order` decimal(14,2) NOT NULL DEFAULT 0,
  `starts_at` datetime(6) NULL,
  `expires_at` datetime(6) NULL,
  `max_uses` int NULL,
  `used_count` int NOT NULL DEFAULT 0,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `coupons_code_key` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `customer_addresses` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `label` mediumtext NOT NULL,
  `full_name` mediumtext NOT NULL,
  `company` mediumtext NULL,
  `phone` mediumtext NOT NULL,
  `country` mediumtext NOT NULL,
  `state` mediumtext NULL,
  `city` mediumtext NOT NULL,
  `area` mediumtext NULL,
  `street` mediumtext NOT NULL,
  `apartment` mediumtext NULL,
  `postal_code` mediumtext NULL,
  `is_default_shipping` tinyint(1) NOT NULL DEFAULT 0,
  `is_default_billing` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `customer_addresses_owner` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `incomplete_orders` (
  `id` char(36) NOT NULL,
  `session_id` char(36) NOT NULL,
  `token_hash` mediumtext NOT NULL,
  `customer_name` mediumtext NOT NULL,
  `phone` mediumtext NOT NULL,
  `email` mediumtext NOT NULL,
  `billing` json NOT NULL,
  `shipping_address` json NOT NULL,
  `items` json NOT NULL,
  `shipping_method` mediumtext NOT NULL,
  `coupon_code` mediumtext NOT NULL,
  `notes` mediumtext NOT NULL,
  `subtotal` decimal(14,2) NOT NULL DEFAULT 0,
  `shipping_fee` decimal(14,2) NOT NULL DEFAULT 0,
  `vat_amount` decimal(14,2) NOT NULL DEFAULT 0,
  `total` decimal(14,2) NOT NULL DEFAULT 0,
  `quote_required` tinyint(1) NOT NULL DEFAULT 0,
  `status` mediumtext NOT NULL,
  `converted_order_id` char(36) NULL,
  `revision` bigint NOT NULL DEFAULT 0,
  `created_at` datetime(6) NOT NULL,
  `last_activity_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `incomplete_orders_converted_order_id_key` (`converted_order_id`),
  UNIQUE KEY `incomplete_orders_session_id_key` (`session_id`),
  CONSTRAINT `incomplete_orders_converted_order_id_fkey` FOREIGN KEY (`converted_order_id`) REFERENCES `checkout_orders` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `inventory_levels` (
  `product_id` varchar(191) NOT NULL,
  `quantity` int NOT NULL DEFAULT 0,
  `low_threshold` int NOT NULL DEFAULT 5,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`product_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `newsletter_subscribers` (
  `id` char(36) NOT NULL,
  `email` varchar(191) NOT NULL,
  `status` mediumtext NOT NULL,
  `consent_at` datetime(6) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `newsletter_subscribers_email_key` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notification_receipts` (
  `notification_id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`notification_id`,`user_id`),
  CONSTRAINT `notification_receipts_notification_id_fkey` FOREIGN KEY (`notification_id`) REFERENCES `admin_notifications` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_status_history` (
  `id` char(36) NOT NULL,
  `order_id` char(36) NOT NULL,
  `status` mediumtext NOT NULL,
  `note` mediumtext NOT NULL,
  `changed_by` char(36) NULL,
  `changed_by_email` mediumtext NOT NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `order_status_history_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `checkout_orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `product_reviews` (
  `id` char(36) NOT NULL,
  `product_id` varchar(191) NOT NULL,
  `user_id` char(36) NOT NULL,
  `customer_name` mediumtext NOT NULL,
  `rating` int NOT NULL,
  `review_text` mediumtext NOT NULL,
  `status` mediumtext NOT NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `product_reviews_product_id_user_id_key` (`product_id`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `profiles` (
  `id` char(36) NOT NULL,
  `full_name` mediumtext NOT NULL,
  `phone` mediumtext NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `is_blocked` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `return_history` (
  `id` char(36) NOT NULL,
  `return_id` char(36) NOT NULL,
  `status` mediumtext NOT NULL,
  `refund_status` mediumtext NOT NULL,
  `note` mediumtext NOT NULL,
  `actor` char(36) NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `return_history_return_id_fkey` FOREIGN KEY (`return_id`) REFERENCES `return_requests` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `return_requests` (
  `id` char(36) NOT NULL,
  `order_id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `customer_name` mediumtext NOT NULL,
  `items` json NOT NULL,
  `reason` mediumtext NOT NULL,
  `status` mediumtext NOT NULL,
  `refund_status` mediumtext NOT NULL,
  `internal_notes` mediumtext NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `return_requests_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `checkout_orders` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `stock_movements` (
  `id` char(36) NOT NULL,
  `product_id` mediumtext NOT NULL,
  `before_quantity` int NULL,
  `after_quantity` int NOT NULL,
  `reason` mediumtext NOT NULL,
  `order_id` char(36) NULL,
  `actor` char(36) NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `submission_limits` (
  `key` varchar(191) NOT NULL,
  `window_start` datetime(6) NOT NULL,
  `attempts` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_roles` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `role` varchar(191) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_roles_user_id_role_key` (`user_id`,`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS=1;
