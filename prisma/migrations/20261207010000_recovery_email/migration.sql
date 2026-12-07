ALTER TABLE `User` ADD COLUMN `recoveryEmail` VARCHAR(254) NULL;
CREATE UNIQUE INDEX `User_recoveryEmail_key` ON `User`(`recoveryEmail`);
CREATE TABLE `RecoveryToken` (
  `tokenHash` CHAR(64) NOT NULL, `userId` VARCHAR(191) NOT NULL,
  `purpose` VARCHAR(20) NOT NULL, `email` VARCHAR(254) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`tokenHash`), INDEX `RecoveryToken_userId_purpose_idx` (`userId`, `purpose`),
  INDEX `RecoveryToken_expiresAt_idx` (`expiresAt`),
  CONSTRAINT `RecoveryToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
