-- 重建 site_config 为 key-value 结构（开发阶段，允许丢弃原有单行数据）
DROP TABLE `site_config`;

-- CreateTable
CREATE TABLE `site_config` (
    `key` VARCHAR(64) NOT NULL,
    `data` JSON NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `images` (
    `id` CHAR(25) NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `filename` VARCHAR(255) NOT NULL,
    `mime_type` VARCHAR(64) NOT NULL,
    `size` INTEGER NOT NULL,
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `images_key_key`(`key`),
    INDEX `images_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
