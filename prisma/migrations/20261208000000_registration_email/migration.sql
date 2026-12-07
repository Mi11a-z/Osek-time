ALTER TABLE `User` ADD COLUMN `email` VARCHAR(254) NULL, ADD UNIQUE INDEX `User_email_key` (`email`);
