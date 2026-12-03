CREATE TABLE `PollBallot` (
  `postId` BIGINT UNSIGNED NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `choices` JSON NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`postId`, `userId`),
  INDEX `PollBallot_userId_idx` (`userId`),
  CONSTRAINT `PollBallot_postId_fkey` FOREIGN KEY (`postId`) REFERENCES `Post`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `PollBallot_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
