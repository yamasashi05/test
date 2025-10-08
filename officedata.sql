-- phpMyAdmin SQL Dump
-- version 5.2.0
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Jun 24, 2025 at 08:04 AM
-- Server version: 10.4.25-MariaDB
-- PHP Version: 8.1.10

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `officedata`
--

-- --------------------------------------------------------

--
-- Table structure for table `auth_logs`
--

CREATE TABLE `auth_logs` (
  `id` int(11) NOT NULL,
  `username` varchar(100) DEFAULT NULL,
  `action` varchar(50) DEFAULT NULL,
  `role` varchar(50) DEFAULT NULL,
  `timestamp` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `auth_logs`
--

INSERT INTO `auth_logs` (`id`, `username`, `action`, `role`, `timestamp`) VALUES
(1, 'admin', 'login', 'admin', '2025-05-16 04:23:13'),
(2, 'user4', 'login', 'employee', '2025-05-16 04:30:41'),
(3, 'User', 'login', 'employee', '2025-05-16 04:37:11'),
(4, 'fepo', 'login', 'employee', '2025-05-16 05:56:02'),
(5, 'admin', 'login', 'admin', '2025-05-16 06:24:01'),
(6, 'user2', 'login', 'employee', '2025-05-16 06:37:30'),
(7, 'admin', 'login', 'admin', '2025-05-16 06:43:21'),
(8, 'User', 'login', 'employee', '2025-05-16 07:08:55'),
(9, 'admin', 'login', 'admin', '2025-05-16 07:09:07'),
(10, 'admin', 'login', 'admin', '2025-05-16 07:32:25'),
(11, 'admin', 'login', 'admin', '2025-05-16 07:48:14'),
(12, 'admin', 'login', 'admin', '2025-05-16 07:54:08'),
(13, 'admin', 'login', 'admin', '2025-05-16 12:19:35'),
(14, 'admin', 'login', 'admin', '2025-05-18 13:47:29'),
(15, 'admin', 'login', 'admin', '2025-05-19 01:49:24'),
(16, 'admin', 'login', 'admin', '2025-05-19 03:09:27'),
(17, 'admin', 'login', 'admin', '2025-05-19 04:11:37'),
(18, 'fepo', 'login', 'employee', '2025-05-19 04:17:58'),
(19, 'admin', 'login', 'admin', '2025-05-19 04:26:40'),
(20, 'fepo', 'login', 'employee', '2025-05-19 04:26:59'),
(21, 'Kannika', 'login', 'employee', '2025-05-19 04:29:56'),
(22, 'admin', 'login', 'admin', '2025-05-19 04:34:29'),
(23, 'admin', 'login', 'admin', '2025-05-19 04:56:52'),
(24, 'admin', 'login', 'admin', '2025-05-19 05:23:22'),
(25, 'admin', 'login', 'admin', '2025-05-19 07:38:36'),
(26, '01100000000', 'login', 'employee', '2025-05-19 10:26:25'),
(27, 'admin', 'login', 'admin', '2025-05-19 11:44:17'),
(28, 'admin', 'login', 'admin', '2025-05-20 01:33:50'),
(29, 'User', 'login', 'employee', '2025-05-20 03:46:05'),
(30, 'admin', 'login', 'admin', '2025-05-20 04:03:12'),
(31, 'fepo', 'login', 'employee', '2025-05-20 07:04:32'),
(32, 'admin', 'login', 'admin', '2025-05-20 07:05:54'),
(33, 'admin', 'login', 'admin', '2025-05-20 07:22:12'),
(34, 'fepo', 'login', 'employee', '2025-05-20 07:29:36'),
(35, 'fepo', 'login', 'employee', '2025-05-20 07:37:33'),
(36, 'fepo', 'login', 'employee', '2025-05-20 07:38:42'),
(37, 'fight', 'login', 'employee', '2025-05-20 07:41:57'),
(38, 'fight', 'login', 'employee', '2025-05-20 07:42:24'),
(39, 'fight', 'login', 'employee', '2025-05-20 07:44:51'),
(40, 'fepo', 'login', 'employee', '2025-05-20 07:51:43'),
(41, 'admin', 'login', 'admin', '2025-05-20 07:51:55'),
(42, 'admin', 'login', 'admin', '2025-05-20 07:53:46'),
(43, 'admin', 'login', 'admin', '2025-05-20 07:54:23'),
(44, 'admin', 'login', 'admin', '2025-05-20 09:10:21'),
(45, 'admin', 'login', 'admin', '2025-05-20 10:08:19'),
(46, 'admin', 'login', 'admin', '2025-05-20 10:35:43'),
(47, 'admin', 'login', 'admin', '2025-05-21 01:57:12'),
(48, 'admin', 'login', 'admin', '2025-05-21 03:27:49'),
(49, 'admin', 'login', 'admin', '2025-05-21 04:03:08'),
(50, 'Kannika', 'login', 'employee', '2025-05-21 04:17:58'),
(51, 'User', 'login', 'employee', '2025-05-21 04:21:18'),
(52, 'admin', 'login', 'admin', '2025-05-21 06:14:26'),
(53, 'User', 'login', 'employee', '2025-05-21 06:38:18'),
(54, 'User', 'login', 'employee', '2025-05-21 06:45:38'),
(55, 'User', 'login', 'employee', '2025-05-21 07:01:42'),
(56, 'admin', 'login', 'admin', '2025-05-21 07:09:12'),
(57, 'admin', 'login', 'admin', '2025-05-21 07:43:20'),
(58, 'admin', 'login', 'admin', '2025-05-21 08:15:19'),
(59, 'admin', 'login', 'admin', '2025-05-21 09:06:28'),
(60, 'User', 'login', 'employee', '2025-05-21 09:15:02'),
(61, 'User', 'login', 'employee', '2025-05-21 09:39:05'),
(62, 'admin', 'login', 'admin', '2025-05-21 09:46:29'),
(63, 'User', 'login', 'employee', '2025-05-21 09:52:58'),
(64, 'admin', 'login', 'admin', '2025-05-21 10:09:23'),
(65, 'admin', 'login', 'admin', '2025-05-21 10:12:22'),
(66, 'admin', 'login', 'admin', '2025-05-21 10:23:21'),
(67, 'fepo', 'login', 'employee', '2025-05-21 10:27:40'),
(68, 'admin', 'login', 'admin', '2025-05-21 10:39:52'),
(69, 'admin', 'login', 'admin', '2025-05-21 10:56:16'),
(70, 'admin', 'login', 'admin', '2025-05-22 02:48:47'),
(71, 'admin', 'login', 'admin', '2025-05-22 03:03:19'),
(72, 'admin', 'login', 'admin', '2025-05-22 03:17:02'),
(73, 'admin', 'login', 'admin', '2025-05-22 03:27:30'),
(74, 'admin', 'login', 'admin', '2025-05-22 03:33:43'),
(75, 'admin', 'login', 'admin', '2025-05-22 04:00:11'),
(76, 'admin', 'login', 'admin', '2025-05-22 04:24:52'),
(77, 'admin', 'login', 'admin', '2025-05-22 06:34:00'),
(78, 'User', 'login', 'employee', '2025-05-22 06:50:40'),
(79, 'User', 'login', 'employee', '2025-05-22 07:16:40'),
(80, 'User', 'login', 'employee', '2025-05-22 11:05:20'),
(81, 'User', 'login', 'employee', '2025-05-22 11:05:20'),
(82, 'admin', 'login', 'admin', '2025-05-22 11:13:52'),
(83, 'admin', 'login', 'admin', '2025-05-22 11:36:16'),
(84, 'User', 'login', 'employee', '2025-05-23 02:03:13'),
(85, 'User', 'login', 'employee', '2025-05-23 02:03:58'),
(86, 'User', 'login', 'employee', '2025-05-23 02:05:45'),
(87, 'admin', 'login', 'admin', '2025-05-23 02:05:57'),
(88, 'User', 'login', 'employee', '2025-05-23 02:12:58'),
(89, 'admin', 'login', 'admin', '2025-05-23 02:17:28'),
(90, 'admin', 'login', 'admin', '2025-05-23 02:21:02'),
(91, 'admin', 'login', 'admin', '2025-05-23 02:49:24'),
(92, 'User', 'login', 'employee', '2025-05-23 03:43:56'),
(93, 'admin', 'login', 'admin', '2025-05-23 04:07:15'),
(94, 'admin', 'login', 'admin', '2025-05-23 06:28:37'),
(95, 'admin', 'login', 'admin', '2025-05-23 07:16:33'),
(96, 'admin', 'login', 'admin', '2025-05-23 07:26:18'),
(97, 'User', 'login', 'employee', '2025-05-23 07:44:47'),
(98, 'admin', 'login', 'admin', '2025-05-23 11:24:17'),
(99, 'admin', 'login', 'admin', '2025-05-23 12:03:46'),
(100, 'admin', 'login', 'admin', '2025-05-26 01:37:48'),
(101, 'admin', 'login', 'admin', '2025-05-26 01:37:48'),
(102, 'admin', 'login', 'admin', '2025-05-26 06:13:20'),
(103, 'admin', 'login', 'admin', '2025-05-26 06:26:22'),
(104, 'admin', 'login', 'admin', '2025-05-26 06:46:49'),
(105, 'admin', 'login', 'admin', '2025-05-26 07:00:34'),
(106, 'admin', 'login', 'admin', '2025-05-26 07:10:13'),
(107, 'admin', 'login', 'admin', '2025-05-27 02:15:30'),
(108, 'admin', 'login', 'admin', '2025-05-27 02:18:58'),
(109, 'admin', 'login', 'admin', '2025-05-27 02:37:12'),
(110, 'admin', 'login', 'admin', '2025-05-27 02:55:49'),
(111, 'admin', 'login', 'admin', '2025-05-27 03:00:41'),
(112, 'admin', 'login', 'admin', '2025-05-27 03:41:37'),
(113, 'admin', 'login', 'admin', '2025-05-27 03:50:12'),
(114, 'admin', 'login', 'admin', '2025-05-27 03:55:56'),
(115, 'admin', 'login', 'admin', '2025-05-27 09:51:49'),
(116, 'admin', 'login', 'admin', '2025-05-27 10:38:59'),
(117, 'admin', 'login', 'admin', '2025-05-28 01:30:20'),
(118, 'User', 'login', 'employee', '2025-05-28 02:25:42'),
(119, 'admin', 'login', 'admin', '2025-05-28 02:26:01'),
(120, 'User', 'login', 'employee', '2025-05-28 02:42:12'),
(121, 'admin', 'login', 'admin', '2025-05-28 02:43:12'),
(122, 'User', 'login', 'employee', '2025-05-28 06:56:58'),
(123, 'admin', 'login', 'admin', '2025-05-28 06:58:02'),
(124, 'User', 'login', 'employee', '2025-05-28 06:59:09'),
(125, 'admin', 'login', 'admin', '2025-05-28 07:13:36'),
(126, 'admin', 'login', 'admin', '2025-05-28 07:40:33'),
(127, 'admin', 'login', 'admin', '2025-05-28 10:33:07'),
(128, 'admin', 'login', 'admin', '2025-05-28 10:39:53'),
(129, 'admin', 'login', 'admin', '2025-05-29 03:18:06'),
(130, 'admin', 'login', 'admin', '2025-05-29 06:08:54'),
(131, 'admin', 'login', 'admin', '2025-05-29 06:27:33'),
(132, 'admin', 'login', 'admin', '2025-05-29 07:17:25'),
(133, 'admin', 'login', 'admin', '2025-05-29 07:55:50'),
(134, 'admin', 'login', 'admin', '2025-05-29 10:43:53'),
(135, 'admin', 'login', 'admin', '2025-05-29 12:05:56'),
(136, 'admin', 'login', 'admin', '2025-05-29 12:18:00'),
(137, 'admin', 'login', 'admin', '2025-05-30 03:18:50'),
(138, 'admin', 'login', 'admin', '2025-05-30 08:07:43'),
(139, 'admin', 'login', 'admin', '2025-05-30 08:29:08'),
(140, 'admin', 'login', 'admin', '2025-05-30 11:58:04'),
(141, 'admin', 'login', 'admin', '2025-05-30 12:16:54'),
(142, 'admin', 'login', 'admin', '2025-05-31 06:13:32'),
(143, 'admin', 'login', 'admin', '2025-05-31 10:39:16'),
(144, 'admin', 'login', 'admin', '2025-06-02 01:30:43'),
(145, 'admin', 'login', 'admin', '2025-06-02 01:58:19'),
(146, 'User', 'login', 'employee', '2025-06-02 02:03:34'),
(147, 'admin', 'login', 'admin', '2025-06-02 02:03:38'),
(148, 'User', 'login', 'employee', '2025-06-02 02:09:47'),
(149, 'admin', 'login', 'admin', '2025-06-02 02:10:15'),
(150, 'admin', 'login', 'admin', '2025-06-02 02:12:05'),
(151, 'admin', 'login', 'admin', '2025-06-02 03:41:28'),
(152, 'User', 'login', 'employee', '2025-06-02 04:07:14'),
(153, 'admin', 'login', 'admin', '2025-06-02 04:08:47'),
(154, 'admin', 'login', 'admin', '2025-06-02 05:12:23'),
(155, 'admin', 'login', 'admin', '2025-06-02 06:02:26'),
(156, 'admin', 'login', 'admin', '2025-06-02 06:03:11'),
(157, 'admin', 'login', 'admin', '2025-06-02 06:03:23'),
(158, 'admin', 'login', 'admin', '2025-06-02 06:04:14'),
(159, 'admin', 'login', 'admin', '2025-06-02 06:05:20'),
(160, 'admin', 'login', 'admin', '2025-06-02 06:33:42'),
(161, 'admin', 'login', 'admin', '2025-06-02 06:38:14'),
(162, 'admin', 'login', 'admin', '2025-06-02 07:58:17'),
(163, 'admin', 'login', 'admin', '2025-06-02 08:28:25'),
(164, 'admin', 'login', 'admin', '2025-06-02 08:30:15'),
(165, 'admin', 'login', 'admin', '2025-06-02 08:38:24'),
(166, 'admin', 'login', 'admin', '2025-06-02 08:40:36'),
(167, 'admin', 'login', 'admin', '2025-06-02 08:45:02'),
(168, 'admin', 'login', 'admin', '2025-06-02 09:30:47'),
(169, 'admin', 'login', 'admin', '2025-06-02 10:07:15'),
(170, 'User', 'login', 'employee', '2025-06-02 10:15:04'),
(171, 'User', 'login', 'employee', '2025-06-02 10:20:35'),
(172, 'admin', 'login', 'admin', '2025-06-02 10:20:52'),
(173, 'admin', 'login', 'admin', '2025-06-03 02:30:37'),
(174, 'admin', 'login', 'admin', '2025-06-03 02:45:24'),
(175, 'admin', 'login', 'admin', '2025-06-03 03:59:44'),
(176, 'admin', 'login', 'admin', '2025-06-03 04:15:21'),
(177, 'admin', 'login', 'admin', '2025-06-03 07:04:24'),
(178, 'admin', 'login', 'admin', '2025-06-03 07:21:45'),
(179, 'admin', 'login', 'admin', '2025-06-03 07:23:55'),
(180, 'admin', 'login', 'admin', '2025-06-03 07:49:39'),
(181, 'admin', 'login', 'admin', '2025-06-03 08:21:17'),
(182, 'admin', 'login', 'admin', '2025-06-03 08:23:11'),
(183, 'admin', 'login', 'admin', '2025-06-03 08:23:53'),
(184, 'admin', 'login', 'admin', '2025-06-03 08:24:12'),
(185, 'admin', 'login', 'admin', '2025-06-03 10:08:23'),
(186, 'admin', 'login', 'admin', '2025-06-03 10:43:38'),
(187, 'admin', 'login', 'admin', '2025-06-03 10:53:59'),
(188, 'admin', 'login', 'admin', '2025-06-03 11:02:48'),
(189, 'admin', 'login', 'admin', '2025-06-04 03:04:09'),
(190, 'admin', 'login', 'admin', '2025-06-04 03:06:34'),
(191, 'admin', 'login', 'admin', '2025-06-04 03:12:43'),
(192, 'admin', 'login', 'admin', '2025-06-04 03:19:06'),
(193, 'admin', 'login', 'admin', '2025-06-04 03:32:28'),
(194, 'admin', 'login', 'admin', '2025-06-04 04:08:50'),
(195, 'admin', 'login', 'admin', '2025-06-04 04:47:14'),
(196, 'admin', 'login', 'admin', '2025-06-04 04:47:14'),
(197, 'admin', 'login', 'admin', '2025-06-04 07:02:53'),
(198, 'admin', 'login', 'admin', '2025-06-04 07:43:47'),
(199, 'admin', 'login', 'admin', '2025-06-04 09:44:18'),
(200, 'admin', 'login', 'admin', '2025-06-04 10:00:29'),
(201, 'admin', 'login', 'admin', '2025-06-05 01:51:02'),
(202, 'User', 'login', 'employee', '2025-06-05 02:39:29'),
(203, 'admin', 'login', 'admin', '2025-06-05 02:39:41'),
(204, 'admin', 'login', 'admin', '2025-06-05 03:46:37'),
(205, 'admin', 'login', 'admin', '2025-06-05 04:09:29'),
(206, 'admin', 'login', 'admin', '2025-06-05 04:34:52'),
(207, 'admin', 'login', 'admin', '2025-06-05 04:49:19'),
(208, 'admin', 'login', 'admin', '2025-06-05 05:36:11'),
(209, 'admin', 'login', 'admin', '2025-06-05 06:17:17'),
(210, 'admin', 'login', 'admin', '2025-06-05 07:39:39'),
(211, 'admin', 'login', 'admin', '2025-06-05 07:52:01'),
(212, 'admin', 'login', 'admin', '2025-06-05 09:01:38'),
(213, 'admin', 'login', 'admin', '2025-06-05 10:02:28'),
(214, 'admin', 'login', 'admin', '2025-06-05 11:02:33'),
(215, 'admin', 'login', 'admin', '2025-06-05 11:18:31'),
(216, 'admin', 'login', 'admin', '2025-06-09 01:40:28'),
(217, 'admin', 'login', 'admin', '2025-06-09 02:04:00'),
(218, 'admin', 'login', 'admin', '2025-06-09 03:11:11'),
(219, 'admin', 'login', 'admin', '2025-06-09 03:35:00'),
(220, 'admin', 'login', 'admin', '2025-06-09 03:55:57'),
(221, 'admin', 'login', 'admin', '2025-06-09 04:27:44'),
(222, 'admin', 'login', 'admin', '2025-06-09 04:27:44'),
(223, 'admin', 'login', 'admin', '2025-06-09 06:38:49'),
(224, 'admin', 'login', 'admin', '2025-06-09 06:44:32'),
(225, 'admin', 'login', 'admin', '2025-06-10 03:23:12'),
(226, 'admin', 'login', 'admin', '2025-06-10 06:13:04'),
(227, 'admin', 'login', 'admin', '2025-06-10 10:39:43'),
(228, 'admin', 'login', 'admin', '2025-06-10 11:37:25'),
(229, 'admin', 'login', 'admin', '2025-06-10 12:02:15'),
(230, 'admin', 'login', 'admin', '2025-06-11 01:53:52'),
(231, 'admin', 'login', 'admin', '2025-06-11 06:05:21'),
(232, 'admin', 'login', 'admin', '2025-06-11 06:16:42'),
(233, 'admin', 'login', 'admin', '2025-06-11 09:11:50'),
(234, 'admin', 'login', 'admin', '2025-06-11 09:32:23'),
(235, 'admin', 'login', 'admin', '2025-06-12 02:19:51'),
(236, 'admin', 'login', 'admin', '2025-06-12 02:31:44'),
(237, 'admin', 'login', 'admin', '2025-06-12 07:47:58'),
(238, 'admin', 'login', 'admin', '2025-06-16 01:35:13'),
(239, 'admin', 'login', 'admin', '2025-06-16 01:38:20'),
(240, 'admin', 'login', 'admin', '2025-06-16 01:51:10'),
(241, 'admin', 'login', 'admin', '2025-06-16 02:34:13'),
(242, 'admin', 'login', 'admin', '2025-06-16 02:42:19'),
(243, 'admin', 'login', 'admin', '2025-06-16 02:56:18'),
(244, 'admin', 'login', 'admin', '2025-06-16 03:02:23'),
(245, 'admin', 'login', 'admin', '2025-06-16 03:09:19'),
(246, 'admin', 'login', 'admin', '2025-06-16 03:10:02'),
(247, 'admin', 'login', 'admin', '2025-06-16 06:00:33'),
(248, 'admin', 'login', 'admin', '2025-06-16 06:23:33'),
(249, 'admin', 'login', 'admin', '2025-06-16 06:25:34'),
(250, 'admin', 'login', 'admin', '2025-06-16 06:26:06'),
(251, 'admin', 'login', 'admin', '2025-06-16 06:44:09'),
(252, 'admin', 'login', 'admin', '2025-06-16 07:45:13'),
(253, 'admin', 'login', 'admin', '2025-06-16 07:54:53'),
(254, 'admin', 'login', 'admin', '2025-06-16 07:59:40'),
(255, 'admin', 'login', 'admin', '2025-06-16 08:08:03'),
(256, 'admin', 'login', 'admin', '2025-06-16 08:23:34'),
(257, 'admin', 'login', 'admin', '2025-06-16 08:44:40'),
(258, 'admin', 'login', 'admin', '2025-06-16 08:55:27'),
(259, 'admin', 'login', 'admin', '2025-06-16 09:00:10'),
(260, 'admin', 'login', 'admin', '2025-06-16 09:02:10'),
(261, 'admin', 'login', 'admin', '2025-06-16 09:22:25'),
(262, 'admin', 'login', 'admin', '2025-06-16 09:44:28'),
(263, 'admin', 'login', 'admin', '2025-06-16 09:45:18'),
(264, 'admin', 'login', 'admin', '2025-06-16 10:01:37'),
(265, 'admin', 'login', 'admin', '2025-06-16 10:05:10'),
(266, 'admin', 'login', 'admin', '2025-06-16 10:14:23'),
(267, 'admin', 'login', 'admin', '2025-06-16 10:31:10'),
(268, 'admin', 'login', 'admin', '2025-06-16 11:20:53'),
(269, 'admin', 'login', 'admin', '2025-06-17 01:40:47'),
(270, 'admin', 'login', 'admin', '2025-06-17 01:45:08'),
(271, 'admin', 'login', 'admin', '2025-06-17 04:03:06'),
(272, 'admin', 'login', 'admin', '2025-06-17 09:40:18'),
(273, 'admin', 'login', 'admin', '2025-06-17 09:43:09'),
(274, 'admin', 'login', 'admin', '2025-06-18 01:35:50'),
(275, 'admin', 'login', 'admin', '2025-06-18 02:17:10'),
(276, 'admin', 'login', 'admin', '2025-06-18 02:22:35'),
(277, 'admin', 'login', 'admin', '2025-06-18 02:45:16'),
(278, 'admin', 'login', 'admin', '2025-06-18 02:46:01'),
(279, 'admin', 'login', 'admin', '2025-06-18 04:13:29'),
(280, 'User', 'login', 'employee', '2025-06-18 04:13:58'),
(281, 'admin', 'login', 'admin', '2025-06-18 04:24:23'),
(282, 'admin', 'login', 'admin', '2025-06-18 06:30:00'),
(283, 'admin', 'login', 'admin', '2025-06-18 06:35:25'),
(284, 'admin', 'login', 'admin', '2025-06-18 08:34:42'),
(285, 'admin', 'login', 'admin', '2025-06-18 10:21:48'),
(286, 'User', 'login', 'employee', '2025-06-18 10:22:05'),
(287, 'admin', 'login', 'admin', '2025-06-18 10:23:20'),
(288, 'admin', 'login', 'admin', '2025-06-19 01:44:31'),
(289, 'admin', 'login', 'admin', '2025-06-19 02:10:53'),
(290, 'admin', 'login', 'admin', '2025-06-19 02:26:20'),
(291, 'admin', 'login', 'admin', '2025-06-19 02:38:23'),
(292, 'admin', 'login', 'admin', '2025-06-19 03:20:00'),
(293, 'admin', 'login', 'admin', '2025-06-19 04:23:42'),
(294, 'User', 'login', 'employee', '2025-06-19 09:41:03'),
(295, 'User', 'login', 'employee', '2025-06-19 09:44:28'),
(296, 'admin', 'login', 'admin', '2025-06-19 09:44:43'),
(297, 'admin', 'login', 'admin', '2025-06-19 09:48:08'),
(298, 'User', 'login', 'employee', '2025-06-20 02:01:19'),
(299, 'admin', 'login', 'admin', '2025-06-20 02:04:37'),
(300, 'admin', 'login', 'admin', '2025-06-20 02:07:56'),
(301, 'User', 'login', 'employee', '2025-06-20 02:39:33'),
(302, 'User', 'login', 'employee', '2025-06-20 03:56:05'),
(303, 'admin', 'login', 'admin', '2025-06-20 08:23:54'),
(304, 'admin', 'login', 'admin', '2025-06-23 01:28:42'),
(305, 'admin', 'login', 'admin', '2025-06-23 06:40:16'),
(306, 'admin', 'login', 'admin', '2025-06-24 01:35:19');

-- --------------------------------------------------------

--
-- Table structure for table `companies`
--

CREATE TABLE `companies` (
  `id` int(11) NOT NULL,
  `company_name` varchar(255) NOT NULL,
  `tax_id` varchar(20) DEFAULT NULL,
  `company_group` varchar(50) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `payment_status` enum('ชำระแล้ว','ยังไม่ชำระ') DEFAULT 'ยังไม่ชำระ'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `companies`
--

INSERT INTO `companies` (`id`, `company_name`, `tax_id`, `company_group`, `created_at`, `payment_status`) VALUES
(12, 'บริษัท อีซี่ สเปซ จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(13, 'บริษัท โปรเจค ไลท์ติ้ง ดีไซน์ จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(14, 'บริษัท ซิน เฮ้อ จำกัด', NULL, 'Nest', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(15, 'บริษัท บางกอกโลหะกิจ จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(16, 'บริษัท แพรว 888 จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(17, 'บริษัท บ้านพลูหลวงโอสถ จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(18, 'บริษัท นิวสเปซ์ อินเตอร์เนชั่นแนล เทรดดิ้ง จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(19, 'บริษัท เซ็นทรัล โลจิสติกส์ จำกัด', NULL, 'EA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(20, 'KOG', NULL, NULL, '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(21, 'BTP', NULL, 'Orn Thai', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(22, 'BTI', NULL, 'Orn Thai', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(23, 'PTF', NULL, 'Orn Thai', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(24, 'KS', NULL, 'Orn Thai', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(25, 'บริษัท เฉิง ซิน คอมเมอร์เชียล จำกัด', NULL, NULL, '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(26, 'บริษัท จัตุรัส ดีซายน์ จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(27, 'บริษัท อีโค่ คัลเชอร์รัล แอสโซซิเอชั่น (ไทยแลนด์) จำกัด', NULL, NULL, '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(28, 'บริษัท ทัศพล เอ็นเตอร์ไพรส์ จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(29, 'บริษัท ไอ.เอ.เอช.พี. จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(30, 'บริษัท นายเสริญ ดีไซนน์ จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(31, 'บริษัท นครหลวงเอสเตท จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(32, 'บริษัท เอ๊าท์เลท ชอป บาย กฤษณ์ จำกัด', NULL, NULL, '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(33, 'บริษัท สยามกิจ สตีล จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(35, 'บริษัท เยส อิท สมาร์ท จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(36, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', NULL, 'BOSS', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(37, 'บริษัท รุ่งอรุณเคหะภัณฑ์ จำกัด', NULL, 'BOSS', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(39, 'บริษัท ถัง หมิง กรีน เฮลท์ จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(40, 'บริษัท เบสท์ อิควิปเม้นท์ เซอร์วิส (ประเทศไทย) จำกัด', NULL, 'EA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(41, 'บริษัท ทวีโชค เทรดดิ้ง จำกัด', NULL, 'BOSS', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(42, 'บริษัท ศูนย์แคด-แคมทันตกรรมทรีเอส จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(43, 'บริษัท ลีฟวิ่ง เทค อินเตอร์เนชั่นแนล จำกัด', NULL, 'BOSS', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(44, 'บริษัท ทีไนน์ สตูดิโอ จำกัด', NULL, 'BOSS', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(45, 'บริษัท แมคกี้แอนด์ทอย จำกัด', NULL, 'BOSS', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(46, 'บริษัท เอส เจเจ เอ็ม ดี จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(47, 'บริษัท การบัญชี อิเล็กทรอนิกส์ จำกัด', NULL, 'EA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(48, 'บริษัท ไทย แทคซ์ แอนด์ ลอว์ จำกัด', NULL, 'TTL', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(49, 'บริษัท สำนักงานอรอนงค์การบัญชีและสอบบัญชี จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(50, 'บริษัท บี.โอ.เอส.เอส. ออดิท แอนด์ แอดไวเซอรี่ จำกัด', NULL, 'BOSS', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(51, 'บริษัท เนส คอร์ปอเรชั่น (ประเทศไทย) จำกัด', NULL, 'Nest', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(52, 'บริษัท ฉางอัน เมดิคอล จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(53, 'บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด', NULL, NULL, '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(54, 'บริษัท โอเวอร์แลพ อาคิเทค สตูดิโอ จำกัด', NULL, 'BOSS', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(55, 'GML Exhibition', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(56, 'บริษัท อรไทย จำกัด', NULL, NULL, '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(57, 'บจก.หลี่ เหริน', NULL, NULL, '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(58, 'บริษัท พิพัฒน์ชล จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(59, 'บริษัท เอ็มเอ็นเค เมดิคอล จำกัด', NULL, 'OA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(61, 'KD. อิมพอร์ท', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(62, 'เพิ่มทรัพย์', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(63, 'พันธุ์ดี รุ่งเรือง', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(64, 'ตวงทรัพย์ บ้านและที่ดิน', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(65, 'กู๊ดไลฟ์ บิซิเนส', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(66, 'ภูพิพัฒน์', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(67, 'พันธุ์ดี โซลูชั่น', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(68, 'เนื้อทอง', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(69, 'พิพัฒนาการ', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(70, 'เอ็น พี โปร', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(71, 'ทีเอ็มที พร็อพเพอร์ตี้', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(72, 'พี พี แพลตเนต', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(73, 'นรารัตน์ (ไทยแลนด์)', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(74, 'พัทยา พาร์ค แลนด์', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(75, 'พันธุ์ดี พัฒนาบ้านและที่ดิน', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(76, 'รวมทรัพย์', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(77, 'พี พี ดี คอร์ปอเรชั่น', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(78, 'นรารัตน์ แลนด์', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(79, 'พี ดี บ้านและที่ดิน', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(80, 'เอ็น พี ดี แลนด์', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(81, 'ปิยารมณ์', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(82, 'นรารัตน์ บิซ', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(83, 'บริษัท ควิกแน็ป ดีเวลลอปเม้นท์ จำกัด', NULL, 'Nest', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(85, 'สมาคมไทย-จีน ( K.Cai)', NULL, 'EA', '2025-06-16 16:18:16', 'ยังไม่ชำระ'),
(86, 'บริษัท พิบบี้ จำกัด', NULL, 'อื่นๆ', '2025-06-16 16:18:16', 'ยังไม่ชำระ');

-- --------------------------------------------------------

--
-- Table structure for table `company_tasks`
--

CREATE TABLE `company_tasks` (
  `id` bigint(20) NOT NULL,
  `company_id` int(11) NOT NULL,
  `task_id` bigint(20) NOT NULL,
  `is_completed` tinyint(1) DEFAULT 0,
  `completed_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `company_tasks`
--

INSERT INTO `company_tasks` (`id`, `company_id`, `task_id`, `is_completed`, `completed_at`) VALUES
(243, 12, 39, 0, NULL),
(244, 13, 39, 0, NULL),
(245, 14, 39, 0, NULL),
(246, 15, 39, 0, NULL),
(247, 16, 39, 0, NULL),
(248, 17, 39, 0, NULL),
(249, 18, 39, 0, NULL),
(250, 19, 39, 0, NULL),
(251, 20, 39, 0, NULL),
(252, 21, 39, 0, NULL),
(253, 22, 39, 0, NULL),
(254, 23, 39, 0, NULL),
(255, 24, 39, 0, NULL),
(256, 25, 39, 0, NULL),
(257, 26, 39, 0, NULL),
(258, 27, 39, 0, NULL),
(259, 28, 39, 0, NULL),
(260, 29, 39, 0, NULL),
(261, 30, 39, 0, NULL),
(262, 31, 39, 0, NULL),
(263, 32, 39, 0, NULL),
(264, 33, 39, 0, NULL),
(265, 35, 39, 0, NULL),
(266, 36, 39, 0, NULL),
(267, 37, 39, 0, NULL),
(268, 39, 39, 0, NULL),
(269, 40, 39, 0, NULL),
(270, 41, 39, 0, NULL),
(271, 42, 39, 0, NULL),
(272, 43, 39, 0, NULL),
(273, 44, 39, 0, NULL),
(274, 45, 39, 0, NULL),
(275, 46, 39, 0, NULL),
(276, 47, 39, 0, NULL),
(277, 48, 39, 0, NULL),
(278, 49, 39, 0, NULL),
(279, 50, 39, 0, NULL),
(280, 51, 39, 0, NULL),
(281, 52, 39, 0, NULL),
(282, 53, 39, 0, NULL),
(283, 54, 39, 0, NULL),
(284, 55, 39, 0, NULL),
(285, 56, 39, 0, NULL),
(286, 57, 39, 0, NULL),
(287, 58, 39, 0, NULL),
(288, 59, 39, 0, NULL),
(289, 61, 39, 0, NULL),
(290, 62, 39, 0, NULL),
(291, 63, 39, 0, NULL),
(292, 64, 39, 0, NULL),
(293, 65, 39, 0, NULL),
(294, 66, 39, 0, NULL),
(295, 67, 39, 0, NULL),
(296, 68, 39, 0, NULL),
(297, 69, 39, 0, NULL),
(298, 70, 39, 0, NULL),
(299, 71, 39, 0, NULL),
(300, 72, 39, 0, NULL),
(301, 73, 39, 0, NULL),
(302, 74, 39, 0, NULL),
(303, 75, 39, 0, NULL),
(304, 76, 39, 0, NULL),
(305, 77, 39, 0, NULL),
(306, 78, 39, 0, NULL),
(307, 79, 39, 0, NULL),
(308, 80, 39, 0, NULL),
(309, 81, 39, 0, NULL),
(310, 82, 39, 0, NULL),
(311, 83, 39, 0, NULL),
(312, 85, 39, 0, NULL),
(313, 86, 39, 0, NULL);

-- --------------------------------------------------------

--
-- Table structure for table `daily_notes`
--

CREATE TABLE `daily_notes` (
  `id` int(11) NOT NULL,
  `note_date` date NOT NULL,
  `note_text` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------------

--
-- Table structure for table `financialsubmission2023`
--

CREATE TABLE `financialsubmission2023` (
  `id` int(11) NOT NULL,
  `accounting_period` varchar(100) DEFAULT NULL,
  `customer_code` varchar(100) DEFAULT NULL,
  `company_name` varchar(255) DEFAULT NULL,
  `tax_id` varchar(100) DEFAULT NULL,
  `lead_name` varchar(100) DEFAULT NULL,
  `accountant` varchar(100) DEFAULT NULL,
  `reviewer` varchar(100) DEFAULT NULL,
  `drafter` varchar(100) DEFAULT NULL,
  `dbd_borjor5` varchar(100) DEFAULT NULL,
  `dbd_submission` varchar(100) DEFAULT NULL,
  `rd_pnd50` varchar(100) DEFAULT NULL,
  `aorn_submission` varchar(100) DEFAULT NULL,
  `status` varchar(100) DEFAULT NULL,
  `accountant_status` varchar(100) DEFAULT NULL,
  `accountant_date` date DEFAULT NULL,
  `reviewer_status` varchar(100) DEFAULT NULL,
  `reviewer_date` date DEFAULT NULL,
  `drafter_status` varchar(100) DEFAULT NULL,
  `drafter_date` date DEFAULT NULL,
  `dbd_borjor5_status` varchar(100) DEFAULT NULL,
  `dbd_submission_status` varchar(100) DEFAULT NULL,
  `rd_pnd50_status` varchar(100) DEFAULT NULL,
  `aorn_submission_status` varchar(100) DEFAULT NULL,
  `updated_at` datetime DEFAULT NULL,
  `note` text DEFAULT NULL,
  `due_date` date DEFAULT NULL,
  `AuditInvoice` varchar(255) DEFAULT NULL,
  `AuditReceipt` varchar(255) DEFAULT NULL,
  `AccountingInvoice` varchar(255) DEFAULT NULL,
  `AccountingReceipt` varchar(255) DEFAULT NULL,
  `invoice_file` varchar(255) DEFAULT NULL,
  `dbd_borjor5_date` date DEFAULT NULL,
  `dbd_submission_date` date DEFAULT NULL,
  `rd_pnd50_date` date DEFAULT NULL,
  `aorn_submission_date` date DEFAULT NULL,
  `supporting_file` varchar(255) DEFAULT NULL,
  `payment_status` enum('ชำระแล้ว','ยังไม่ชำระ') DEFAULT 'ยังไม่ชำระ'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `financialsubmission2023`
--

INSERT INTO `financialsubmission2023` (`id`, `accounting_period`, `customer_code`, `company_name`, `tax_id`, `lead_name`, `accountant`, `reviewer`, `drafter`, `dbd_borjor5`, `dbd_submission`, `rd_pnd50`, `aorn_submission`, `status`, `accountant_status`, `accountant_date`, `reviewer_status`, `reviewer_date`, `drafter_status`, `drafter_date`, `dbd_borjor5_status`, `dbd_submission_status`, `rd_pnd50_status`, `aorn_submission_status`, `updated_at`, `note`, `due_date`, `AuditInvoice`, `AuditReceipt`, `AccountingInvoice`, `AccountingReceipt`, `invoice_file`, `dbd_borjor5_date`, `dbd_submission_date`, `rd_pnd50_date`, `aorn_submission_date`, `supporting_file`, `payment_status`) VALUES
(245, NULL, 'OT', 'บริษัท ลีฟวิ่ง เทค อินเตอร์เนชั่นแนล จำกัด', '0105560151024', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:42:27', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(246, NULL, 'OA', 'บริษัท การบัญชี อิเล็กทรอนิกส์ จำกัด', '0105534091231', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(247, NULL, 'OA', 'บริษัท เนส คอร์ปอเรชั่น (ประเทศไทย) จำกัด', '0105552045555', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(248, NULL, 'OA', 'บริษัท บี.โอ.เอส.เอส. ออดิท แอนด์ แอดไวเซอ', '0105556080827', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(249, NULL, 'OA', 'บริษัท เอเอพลัส ฟู้ดแอนด์เบเวอเรจ จำกัด', '0105561071059', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(250, NULL, 'OT', 'บริษัท ไอซี เว็บ จำกัด', '0105543034902', '', '', '', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, '', '', '', '', '', NULL, NULL, NULL, NULL, '', 'ยังไม่ชำระ'),
(251, NULL, 'CH', 'บริษัท หวาเฉิ้ง เนเจอร์เวิลด์ จำกัด', '0115559013683', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(252, NULL, 'CH', 'สมาคมไทย - จีน พัฒนาการแพทย์แผนจีน', '0993000436377', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(253, NULL, 'CH', 'บริษัท ฉางอัน เมดิคอล จํากัด', '0105563053147', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(254, NULL, 'OT', 'บริษัท โปรเจค ไลท์ติ้งดีไซน์ จำกัด', '0105556020191', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(255, NULL, 'CH', 'บริษัท แอล แอนด์ พี คอนซัลติ้ง จำกัด', '0105565060744', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(256, NULL, 'SK', 'บริษัท ฟอร์เอฟเวอร์ อินเตอร์เนชั่นแนล (ไทยแ', '0105558029373', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(257, NULL, 'SK', 'บริษัท อีโค่ คัลเชอร์รัล แอสโซซิเอชั่น (ไทยแล', '0105558044241', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(258, NULL, 'SK', 'บริษัท ฟรี โฮลดิ้ง กรุ๊ป (ไทยแลนด์) จำกัด', '0105559067180', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(259, NULL, 'SK', 'บริษัท หลานรุย โฟโต้อิเล็กทริค กรุ๊ป (ไทยแล', '0105557181392', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(260, NULL, 'SK', 'บริษัท จาได้ อินเตอร์เนชั่นแนล อ๊อคชั่น จำกัด', '0105561094580', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(261, NULL, 'SK', 'บริษัท ไอ.เอ.เอช.พี. จำกัด', '0105555078896', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(262, NULL, 'SK', 'บริษัท รอยัล เทียนหมิน วิทยาศาสตร์การเกษต', '0105562047241', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(263, NULL, 'PD', 'บริษัท พี.ดี. บ้านและที่ดิน จำกัด', '0105556100542', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(264, NULL, 'PD', 'บริษัท รวมทรัพย์ บ้านและที่ดิน จำกัด', '0105557069983', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(265, NULL, 'PD', 'บริษัท ตวงทรัพย์ บ้านและที่ดิน จำกัด', '0105557085296', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(266, NULL, 'PD', 'บริษัท เพิ่มทรัพย์ พัฒนาบ้านและที่ดิน จำกัด', '0105556199298', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(267, NULL, 'PD', 'บริษัท นรารัตน์ แลนด์ จำกัด', '0105557100554', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(268, NULL, 'OA', 'บริษัท ไทย แทคซ์ แอนด์ ลอว์ จำกัด', '0105552137522', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(269, NULL, 'PD', 'บริษัท นรารัตน์ บิซ จำกัด', '0105557133231', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(270, NULL, 'OT', 'บริษัท เยส อิท สมาร์ท จำกัด', '0105554150372', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(271, NULL, 'OT', 'บริษัท ฟีนิกซ์ รับเบอร์ และ ซิลิโคน จำกัด', '0105533144900', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(272, NULL, 'OT', 'ห้างหุ้นส่วนจำกัด เค.ดี. อิมปอร์ต', '0103529030464', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(273, NULL, 'PD', 'บริษัท นรารัตน์ (ไทยแลนด์) จำกัด', '0105557160514', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:31', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(274, NULL, 'ST', 'บริษัท โคลด์เม้าน์เท่น จํากัด', '0105551071781', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(275, NULL, 'PD', 'บริษัท เอ็นพีดี แลนด์ จำกัด', '0105557160522', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(276, NULL, 'JP', 'บริษัท เจ้าพระยาริเวอร์วิว จำกัด', '0105533082661', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(277, NULL, 'PD', 'บริษัท เอ็น.พี. โปร จำกัด', '0105558114397', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(278, NULL, 'JP', 'บริษัท บ้านเจ้าพระยาพร็อพเพอร์ตี้ จำกัด', '0125537006811', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(279, NULL, 'AN', 'บริษัท นิวสเปซ อินเตอร์เนชั่นแนล เทรดดิ้ง จำ', '0105541015307', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(280, NULL, 'PD', 'บริษัท พิพัฒนาการ จำกัด', '0105559076791', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(281, NULL, 'AN', 'บริษัท เซ็นทรัล โลจิสติกส์ จำกัด', '0105548007644', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(282, NULL, 'AN', 'บริษัท ถัง หมิง กรีน เฮลท์ จำกัด', '0105552134728', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(283, NULL, 'AN', 'บริษัท หลงตู จำกัด', '0105559039607', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(284, NULL, 'PD', 'บริษัท ปิยารมณ์ดีเวลลอปเม้นท์ จำกัด', '0105559139067', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(285, NULL, 'PD', 'บริษัท เนื้อทอง ดีเวลลอปเม้นท์ จำกัด', '0105559139032', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(286, NULL, 'AN', 'สมาคมการค้าภาคตะวันตกเฉียงเหนือจีนไทย', '0109558000042', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(287, NULL, 'MA', 'บริษัท เฉิง ซิน คอมเมอร์เชียล จํากัด (เดิมชื่อแม่', '0105559171289', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(288, NULL, 'TK', 'บริษัท ต้นเครื่อง (1991) จำกัด', '0105534124228', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(289, NULL, 'TK', 'บริษัท ทีสปูน จำกัด', '0105559059985', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(290, NULL, 'PD', 'บริษัท พันธุ์ดี พัฒนาบ้านและที่ดิน จำกัด', '0105553070499', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(291, NULL, 'OA', 'บริษัท สำนักงานอรอนงค์การบัญชีและสอบบั', '0105538002364', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(292, NULL, 'PD', 'บริษัท ภูพิพัฒน์ จํากัด', '0105561031529', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(293, NULL, 'PD', 'บริษัท พี พี ดี คอร์ปอเรชั่น จำกัด', '0105561077651', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(294, NULL, 'PD', 'บริษัท กู๊ดไลฟ์ บิซิเนส จำกัด', '0105561166882', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(295, NULL, 'PD', 'บริษัท พันธุ์ดีโซลูชั่น จํากัด', '0105561166912', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(296, NULL, 'PP', 'บริษัท นายเสริญ ดีไซนน์ จำกัด', '0105553031388', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(297, NULL, 'PD', 'บริษัท พิพัฒน์ชล จำกัด', '0105561044485', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(298, NULL, 'PD', 'บริษัท พันธุ์ดี รุ่งเรือง จำกัด', '0105561050591', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(299, NULL, 'PP', 'บริษัท รุ่งอรุณเคหะภัณฑ์ จำกัด', '0105532058881', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(300, NULL, 'PD', 'บริษัท พี พี แพลนเนต จำกัด', '0105561050566', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(301, NULL, 'PD', 'บริษัท เอ๊าท์เลท ชอป บาย กฤษณ์ จำกัด', '0205562033745', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(302, NULL, 'PD', 'บริษัท ทีเอ็มที พร็อพเพอร์ตี้ กรุ๊ป จำกัด', '0105559050660', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(303, NULL, 'GC', 'ห้างหุ้นส่วนจํากัด แปลงใหญ่ข้าวสีมงคล', '0133564000924', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(304, NULL, 'OT', 'บริษัท ทัศพล เอ็นเตอร์ไพรส์ จำกัด', '0105538066559', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(305, NULL, 'OT', 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '0105548152521', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(306, NULL, 'OT', 'บริษัท จัตุรัส ดีซายน์ จำกัด', '0105545006761', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(307, NULL, 'OT', 'บริษัท ดี คอมพิวเตอร์ ซิสเต็มส์ จำกัด', '0105552013025', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(308, NULL, 'OT', 'บริษัท อีซี่ สเปซ จำกัด (เดิมชื่อ บจก.ที พาร์ค)', '0105531035429', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(309, NULL, 'OT', 'บริษัท เทคนิควิทยา จำกัด', '0105551071897', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(310, NULL, 'OT', 'บริษัท นครหลวงเอสเตท จำกัด', '0105546042655', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(311, NULL, 'OT', 'บริษัท เบสท์ อิควิปเม้นท์ เซอร์วิส (ประเทศไท', '0105540041584', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(312, NULL, 'OT', 'บริษัท พี. คอมมอนเวลธ์ จำกัด', '0105537095563', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(313, NULL, 'OT', 'บริษัท แพรว 888 จำกัด', '0105553079712', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(314, NULL, 'OT', 'บริษัท สยามกิจ สตีล จำกัด', '0105554018849', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(315, NULL, 'OT', 'บริษัท เอส เจเจ เอ็ม ดี จำกัด', '0105552061429', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(316, NULL, 'OT', 'บริษัท ทวีโชค เทรดดิ้ง จำกัด', '0105556097282', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(317, NULL, 'OT', 'บริษัท ศูนย์แดด-แคมทันตกรรมทรีเอส จำกัด', '0105558054980', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(318, NULL, 'OT', 'บริษัท โอเวอร์แลพ อาคิเทค สตูดิโอ จำกัด', '0115558014970', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(319, NULL, 'OT', 'บริษัท ชุ ชา คอมมอนเวลธ์ จำกัด', '0105556167817', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(320, NULL, 'OT', 'บริษัท เอส.เค.เอวี, ดีไซน์ จำกัด', '0105559127531', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:32', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(321, NULL, 'OT', 'บริษัท ทีไนน์ สตูดิโอ จำกัด', '0105560114668', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(322, NULL, 'OT', 'บริษัท ซิน เฮ้อ จำกัด', '0105557144357', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(323, NULL, 'OT', 'บริษัท แมคกี้แอนด์ทอย จำกัด', '0105562182334', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(324, NULL, 'OT', 'บริษัท บางกอกโลหะกิจเครื่องเหล็กเครื่องมือ', '0105524009744', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(325, NULL, 'OT', 'บริษัท ควิก แน็ป ดีเวลลอปเม้นท์ จำกัด', '0125563003603', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(326, NULL, 'OT', 'บริษัท เอ็มเอ็นเค เมดิคอล จำกัด ', '0105564025163', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(327, NULL, 'OT', 'บริษัท พัทยา พาร์ค แลนด์ จำกัด', '0105564100271', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(328, NULL, 'OT', 'บริษัท เบลลักซ์ (ประเทศไทย) จำกัด', '0105560056510', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(329, NULL, 'AD', 'บริษัท เอี่ยมสกุลรัตน์ จำกัด', '0105518001796', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(330, NULL, 'AD', 'บริษัท เค การเกษตร จำกัด', '0105537028246', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(331, NULL, 'AD', 'บริษัท แม่โขง อินเตอร์เทรด จำกัด', '0105547093849', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(332, NULL, 'AD', 'บริษัท ลำปางพูดมาร์เก็ตติ้ง จำกัด', '0105547159947', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(333, NULL, 'AD', 'ห้างหุ้นส่วนจำกัด โยโต ซัพพลาย', '0103550035542', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(334, NULL, 'AD', 'บริษัท ทรัพย์ริมวัง จํากัด', '0105560214557', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(335, NULL, 'AD', 'บริษัท อินท์ ไอที จำกัด', '0105551030236', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(336, NULL, 'AD', 'บริษัท บ้านเนินปาย จํากัด', '0105549113715', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(337, NULL, 'AD', 'บริษัท วีพี เทค จำกัด', '0115547011320', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(338, NULL, 'AD', 'บริษัท กรุงเทพหินทราย จำกัด', '0105533112838', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(339, NULL, 'AD', 'บริษัท สยามกรุงเทพ จำกัด', '0105527019210', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(340, NULL, 'AD', 'บริษัท ฟอร์จูนปั้นจั่น จำกัด', '0105535088471', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(341, NULL, 'AD', 'ห้างหุ้นส่วนจำกัด ไทยสวอลโล่ เทรดดิ้ง', '0103499000872', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(342, NULL, 'AD', 'บริษัท หลิวเจริญ จํากัด', '0125535001464', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(343, NULL, 'AD', 'บริษัท เวเลอร์ เฮลธ์ จํากัด', '0105558041179', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(344, NULL, 'AD', 'บริษัท เวเลอร์ เมด เอเยนซี จํากัด', '0105559012067', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(345, NULL, 'AD', 'โครงการรับทุน สสส.', '0994000005377', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '2025-06-02 12:00:33', '', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ');

-- --------------------------------------------------------

--
-- Table structure for table `financialsubmission2024`
--

CREATE TABLE `financialsubmission2024` (
  `id` int(11) NOT NULL,
  `accounting_period` varchar(100) DEFAULT NULL,
  `customer_code` varchar(100) DEFAULT NULL,
  `company_name` varchar(255) DEFAULT NULL,
  `tax_id` varchar(100) DEFAULT NULL,
  `lead_name` varchar(100) DEFAULT NULL,
  `accountant` varchar(100) DEFAULT NULL,
  `reviewer` varchar(100) DEFAULT NULL,
  `drafter` varchar(100) DEFAULT NULL,
  `dbd_borjor5` varchar(100) DEFAULT NULL,
  `dbd_submission` varchar(100) DEFAULT NULL,
  `rd_pnd50` varchar(100) DEFAULT NULL,
  `aorn_submission` varchar(100) DEFAULT NULL,
  `status` varchar(100) DEFAULT NULL,
  `accountant_status` varchar(100) DEFAULT NULL,
  `accountant_date` date DEFAULT NULL,
  `reviewer_status` varchar(100) DEFAULT NULL,
  `reviewer_date` date DEFAULT NULL,
  `drafter_status` varchar(100) DEFAULT NULL,
  `drafter_date` date DEFAULT NULL,
  `dbd_borjor5_status` varchar(100) DEFAULT NULL,
  `dbd_submission_status` varchar(100) DEFAULT NULL,
  `rd_pnd50_status` varchar(100) DEFAULT NULL,
  `rd_pnd50_reference_no` varchar(100) DEFAULT NULL,
  `aorn_submission_status` varchar(100) DEFAULT NULL,
  `updated_at` datetime DEFAULT NULL,
  `note` text DEFAULT NULL,
  `due_date` date DEFAULT NULL,
  `AuditInvoice` varchar(255) DEFAULT NULL,
  `AuditReceipt` varchar(255) DEFAULT NULL,
  `AccountingInvoice` varchar(255) DEFAULT NULL,
  `AccountingReceipt` varchar(255) DEFAULT NULL,
  `invoice_file` varchar(255) DEFAULT NULL,
  `dbd_borjor5_date` date DEFAULT NULL,
  `dbd_submission_date` date DEFAULT NULL,
  `rd_pnd50_date` date DEFAULT NULL,
  `aorn_submission_date` date DEFAULT NULL,
  `supporting_file` varchar(255) DEFAULT NULL,
  `payment_status` enum('ชำระแล้ว','ยังไม่ชำระ') DEFAULT 'ยังไม่ชำระ'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `financialsubmission2024`
--

INSERT INTO `financialsubmission2024` (`id`, `accounting_period`, `customer_code`, `company_name`, `tax_id`, `lead_name`, `accountant`, `reviewer`, `drafter`, `dbd_borjor5`, `dbd_submission`, `rd_pnd50`, `aorn_submission`, `status`, `accountant_status`, `accountant_date`, `reviewer_status`, `reviewer_date`, `drafter_status`, `drafter_date`, `dbd_borjor5_status`, `dbd_submission_status`, `rd_pnd50_status`, `rd_pnd50_reference_no`, `aorn_submission_status`, `updated_at`, `note`, `due_date`, `AuditInvoice`, `AuditReceipt`, `AccountingInvoice`, `AccountingReceipt`, `invoice_file`, `dbd_borjor5_date`, `dbd_submission_date`, `rd_pnd50_date`, `aorn_submission_date`, `supporting_file`, `payment_status`) VALUES
(980, '', '', 'บริษัท โปรเจค ไลท์ติ้ง ดีไซน์ จำกัด', '', 'นิด', 'พี่อ้อย', 'พี่อ้อน', 'พี่อ้อน', 'นิด', 'นิด', 'นิด', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 15:02:30', '', NULL, '', '', '', '', '', '2025-05-02', '2025-03-04', '2025-03-04', NULL, '', 'ยังไม่ชำระ'),
(981, '', 'OA', 'บริษัท บี.โอ.เอส.เอส. ออดิท แอนด์ แอดไวเซอรี่ จำกัด', '', 'นิด', 'อัน', '', '', 'นิด', 'นิด', 'นิด', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '1899-11-28', 'เสร็จสิ้นแล้ว', '1899-11-28', 'เสร็จสิ้นแล้ว', '1899-11-28', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '68015015641', 'เสร็จสิ้นแล้ว', '2025-06-09 15:03:26', '', '1899-11-27', '', '', '', '', '', '2025-05-03', '2025-06-01', '2025-06-07', '1899-11-28', '', 'ยังไม่ชำระ'),
(982, '', '', 'บริษัท ไอซี เว็บ จำกัด', '', 'นิด', 'พี่อ้อย', 'อ้อน', 'อาร์ท', 'นิด', 'นิด', 'นิด', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-23 10:41:32', '', NULL, 'TTL-INV202408003', 'RE-TTL202410001', 'INV2024080015', 'TAX2024100002', 'http://192.168.0.158:3000/uploads/1747971619243-Payment__4.10.2567.jpg', '2024-08-05', '2024-08-28', '2024-08-28', '2024-08-13', NULL, 'ยังไม่ชำระ'),
(983, '', 'OA', 'บริษัท อรไทย จำกัด', '', 'นิด', 'ครีม', '', '', 'นิด', 'นิด', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '1899-11-28', 'เสร็จสิ้นแล้ว', '1899-11-28', 'เสร็จสิ้นแล้ว', '1899-11-28', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'p500002630833', 'เสร็จสิ้นแล้ว', '2025-06-17 13:55:39', '', '1899-11-23', '', '', '', '', '', '2025-05-03', '2025-06-01', '2025-06-07', '1899-11-28', '', 'ยังไม่ชำระ'),
(984, '', 'CH 2', 'สมาคมไทย - จีน พัฒนาการแพทย์แผนจีน', '', 'นิด', 'ครีม', 'นิด', 'ครีม', 'ไม่มี', 'ส่งกรมปกครอง คุณไช่มารับ 28/5/25', 'ภงด.55 นิด ', 'นิด', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-28 18:02:39', '', NULL, '', '', '', '', '', NULL, NULL, '2025-05-23', '2025-05-19', '', 'ยังไม่ชำระ'),
(985, '', 'CH 5', 'บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด', '', 'พี่ใหม่', 'ตอง+พี่ใหม่', 'ใหม่+พี่อ้อน', 'ใบตอง', 'นิด', 'นิด', 'นิด', 'ใบตอง', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '', 'เสร็จสิ้นแล้ว', '2025-06-17 11:07:59', '', '0000-00-00', '', '', '', '', '', '2025-05-13', '2025-05-31', '2025-05-31', '2025-05-29', '', 'ยังไม่ชำระ'),
(986, '', 'CH 4', 'บริษัท แอล แอนด์ พี คอนซัลติ้ง จำกัด', '', 'นิด', 'ใบตอง', 'นิด', 'อัน', 'นิด', 'ครีม', 'Mai', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:48:58', '', NULL, '', '', '', '', '', '2025-05-06', '2025-06-03', '2025-06-06', '2025-05-27', '', 'ยังไม่ชำระ'),
(987, '', 'CH 3', 'บริษัท ฉางอัน เมดิคอล จำกัด', '', 'พี่ใหม่', 'นานา+พี่ใหม่', 'พี่ใหม่', '', 'นิด', '', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '', 'เสร็จสิ้นแล้ว', '2025-06-17 13:56:10', '', '0000-00-00', '', '', '', '', '', '2025-05-05', '0000-00-00', '2025-06-04', '0000-00-00', '', 'ยังไม่ชำระ'),
(988, '', 'SK', 'บริษัท รักษาความปลอดภัย เอเชีย สเปเชียล ซิเคริตี้ ฟอร์เซส จำกัด', '', 'โด้', 'เอิร์ธ', '', '', 'นิด', '', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 12:02:54', '', NULL, '', '', '', '', '', '2025-05-12', NULL, '2025-06-09', '2025-05-20', '', 'ยังไม่ชำระ'),
(989, '', 'SK', 'บริษัท ไอ.เอ.เอช.พี. จำกัด', '', 'โด้', 'เอิร์ธ+ครีม', '', 'ครีม', 'นิด', '', 'Nid', 'ครีม', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:31:40', '', '0000-00-00', '', '', '', '', '', '2025-05-12', NULL, '2025-06-04', '2025-05-26', '', 'ยังไม่ชำระ'),
(990, '', 'SK', 'บริษัท ฟรี โฮลดิ้ง กรุ๊ป (ไทยแลนด์) จำกัด', '', 'โด้', 'เอิร์ธ+ใบตอง', '', 'เอิร์ท', 'นิด', '', 'Nid', 'เอิร์ท', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 10:40:48', '', NULL, '', '', '', '', 'http://192.168.0.158:3000/uploads/1747968012072-TTL-INV202505016-copy-signed.pdf', '2025-05-12', NULL, '2025-06-04', '2025-05-27', '', 'ยังไม่ชำระ'),
(991, '', NULL, 'บริษัท ลีฟวิ่ง เทค อินเตอร์เนชั่นแนล จำกัด', '', 'นิด', 'พี่อ้อย', 'พี่อ้อน', 'อาร์ท', 'นิด', 'นิด', 'นิด', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-19 14:51:03', NULL, NULL, '', '', '', '', '', '2025-01-08', '2025-01-28', '2025-01-28', NULL, NULL, 'ยังไม่ชำระ'),
(992, '', 'SK', 'บริษัท อีโค่ คัลเชอร์รัล แอสโซซิเอชั่น (ไทยแลนด์) จำกัด', '', 'โด้', 'เอิร์ธ+ครีม', '', 'ครีม', 'นิด', '', 'Mai', 'ครีม', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:16:40', '', NULL, '', '', '', '', '', '2025-05-12', NULL, '2025-06-09', '2025-05-26', '', 'ยังไม่ชำระ'),
(993, '', 'OA', 'บริษัท ไทย แทคซ์ แอนด์ ลอว์ จำกัด', '', 'พี่ใหม่', 'โก้', '', '', 'นิด', 'นิด', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-28 14:16:39', '', NULL, '', '', '', '', '', '2025-04-30', '2025-04-30', NULL, '2025-04-30', '', 'ยังไม่ชำระ'),
(994, '', 'PD', 'บริษัท ตวงทรัพย์ บ้านและที่ดิน จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', 'นิด', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:56:20', '', NULL, '', '', '', '', '', '2025-05-05', '2025-05-29', '2025-06-05', '2025-04-29', '', 'ยังไม่ชำระ'),
(995, '', 'JP', 'บริษัท เจ้าพระยาริเวอร์ วิว จำกัด', '', 'พี่ใหม่', 'อัน', 'นิด', 'อัน', 'นิด', 'นิด', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 18:09:08', '', NULL, '', '', '', '', '', '2025-05-06', '2025-06-04', '2025-06-05', '2025-05-07', '', 'ยังไม่ชำระ'),
(996, '', 'PD', 'บริษัท รวมทรัพย์ บ้านและที่ดิน จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', 'นิด', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:54:04', '', NULL, '', '', '', '', '', '2025-05-05', '2025-06-04', '2025-06-09', '2025-04-29', '', 'ยังไม่ชำระ'),
(997, '', 'PD', 'บริษัท พี.ดี. บ้านและที่ดิน จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', '', 'พี่จุ๋ม', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 18:52:40', '', NULL, '', '', '', '', '', '2025-05-05', NULL, '2025-06-05', NULL, '', 'ยังไม่ชำระ'),
(998, '', 'SK', 'บริษัท รอยัล ทีเค อะกริคัลเชอรัล ดีเวลลอปเมนท์ กรุ๊ป จำกัด', '', 'โด้', 'เอิร์ธ+โก้', '', 'โก้', 'นิด', 'ืnid', '์Nid', 'โก้', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 11:58:43', '', '0000-00-00', '', '', '', '', '', '2025-05-05', '2025-06-03', '2025-06-06', '2025-05-28', '', 'ยังไม่ชำระ'),
(999, '', 'PD', 'บริษัท นรารัตน์ แลนด์ จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', '', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'p500002628662', 'เสร็จสิ้นแล้ว', '2025-06-09 14:57:05', '', NULL, '', '', '', '', '', '2025-05-04', '0000-00-00', '2025-06-09', '2025-04-28', '', 'ยังไม่ชำระ'),
(1000, '', '', 'บริษัท เพิ่มทรัพย์ พัฒนาบ้านและที่ดิน จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', 'นิด', 'นิด', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-28 14:17:36', '', NULL, '', '', '', '', '', '2025-04-30', '2025-04-30', '2025-04-30', NULL, '', 'ยังไม่ชำระ'),
(1001, '', 'PD', 'บริษัท นรารัตน์ บิซ จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', 'ครีม', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 12:04:21', '', NULL, '', '', '', '', '', '2025-05-05', '2025-06-04', '2025-06-09', '2025-04-29', '', 'ยังไม่ชำระ'),
(1002, '', '', 'ห้างหุ้นส่วนจำกัด เค.ดี. อิมปอร์ต', '', 'พี่ใหม่', 'พี่ปู', '', 'พี่นก', 'นิด', 'นิด', 'นิด', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-28 14:17:55', '', NULL, '', '', '', '', '', '2025-04-30', NULL, '2025-04-28', '2025-04-28', '', 'ยังไม่ชำระ'),
(1003, '', 'PD', 'บริษัท นรารัตน์ (ไทยแลนด์) จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', '', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 14:04:22', '', NULL, '', '', '', '', '', '2025-05-05', NULL, '2025-06-09', '2025-04-29', '', 'ยังไม่ชำระ'),
(1004, '', 'PD', 'บริษัท เอ็นพีดี แลนด์ จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', 'นิด', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 12:01:39', '', NULL, '', '', '', '', '', '2025-05-07', '2025-05-28', '2025-06-09', '2025-04-29', '', 'ยังไม่ชำระ'),
(1005, '', '', 'บริษัท เยส อิท สมาร์ท จำกัด', '', 'พี่ใหม่', 'พี่ใหม่', '', 'พี่อ้อน', 'นิด', 'นิด', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-27 11:15:21', 'IN-202505003 - Audit Fee - Y2567,  \nOA-IN2505026 - ค่าปิดงบ - Y2567', '0000-00-00', '', '', '', '', '', '2025-04-30', '2025-04-30', NULL, '2025-04-30', '', 'ยังไม่ชำระ'),
(1006, '', 'PD', 'บริษัท เอ็น.พี. โปร จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 15:49:39', '', NULL, '', '', '', '', '', '2025-05-07', NULL, '2025-06-05', '2025-04-29', '', 'ยังไม่ชำระ'),
(1007, '', 'PD', 'บริษัท พิพัฒนาการ จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', '', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:15:11', '', NULL, '', '', '', '', '', '2025-05-07', NULL, '2025-06-09', '2025-04-29', '', 'ยังไม่ชำระ'),
(1008, '', 'PD', 'บริษัท ปิยารมณ์ดีเวลลอปเม้นท์ จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', '', 'ืnid', 'กันต์', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 17:58:02', '', NULL, '', '', '', '', '', NULL, '2025-06-04', '2025-06-05', '2025-04-29', '', 'ยังไม่ชำระ'),
(1009, '', 'PD', 'บริษัท เนื้อทอง ดีเวลลอปเม้นท์ จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', '', 'Nid', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 10:38:46', '', NULL, '', '', '', '', '', '2025-05-07', NULL, '2025-06-04', '2025-04-29', '', 'ยังไม่ชำระ'),
(1010, '', 'PD', 'บริษัท พันธุ์ดี พัฒนาบ้านและที่ดิน จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', 'นิด', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 18:20:26', '', '1899-11-29', '', '', '', '', '', '2025-06-04', '2025-06-04', '2025-06-05', '2025-04-29', '', 'ยังไม่ชำระ'),
(1011, '', 'AN', 'บริษัท นิวสเปซ์ อินเตอร์เนชั่นแนล เทรดดิ้ง จำกัด', '', 'พี่ใหม่', 'พี่ปู', '', 'มิ้น', 'นิด', 'ืnid', '์Nid', 'มิ้น', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:53:13', '', '1899-11-29', '', '', '', '', '', '2025-05-06', '2025-06-04', '2025-06-06', '2025-05-26', '', 'ยังไม่ชำระ'),
(1012, '', 'PD', 'บริษัท ภูพิพัฒน์ จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', 'นิด', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 17:47:42', '', NULL, '', '', '', '', '', '2025-05-07', '2025-05-28', '2025-06-05', '2025-04-29', '', 'ยังไม่ชำระ'),
(1013, '', 'JP', 'บริษัท บ้านเจ้าพระยาพร็อพเพอร์ตี้ จำกัด', '', 'พี่ใหม่', 'ครีม', 'นิด', 'ครีม', 'นิด', 'นิด', 'นิด', 'ครีม', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 13:47:50', '', NULL, '', '', '', '', '', '2025-05-06', '2025-06-01', '2025-06-01', '2025-05-07', '', 'ยังไม่ชำระ'),
(1014, '', 'PD', 'บริษัท พี พี ดี คอร์ปอเรชั่น จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', 'cream', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 18:03:53', '', NULL, '', '', '', '', '', '2025-05-07', '2025-06-04', '2025-06-05', '2025-04-29', '', 'ยังไม่ชำระ'),
(1015, '', 'PD', 'บริษัท กู๊ดไลฟ์ บิซิเนส จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', 'นิด', 'Nid', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:19:03', '', NULL, '', '', '', '', '', '2025-05-07', '2025-05-28', '2025-06-04', '2025-04-29', '', 'ยังไม่ชำระ'),
(1016, '', 'PD', 'บริษัท พันธุ์ดีโซลูชั่น จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', '', 'พี่จุ๋ม', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 18:53:39', '', NULL, '', '', '', '', '', '2025-05-07', NULL, '2025-06-05', '2025-04-29', '', 'ยังไม่ชำระ'),
(1017, '', 'PD', 'บริษัท พิพัฒน์ชล จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', '', '', 'ครีม', 'พี่จุ๋ม', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 18:52:21', '', NULL, '', '', '', '', '', '2025-05-07', '2025-06-04', '2025-06-05', NULL, '', 'ยังไม่ชำระ'),
(1018, '', 'PD', 'บริษัท พันธุ์ดี รุ่งเรือง จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 18:16:12', '', NULL, '', '', '', '', '', '2025-05-09', '2025-06-04', '2025-06-05', '2025-04-29', '', 'ยังไม่ชำระ'),
(1019, '', 'PD', 'บริษัท พี พี แพลนเนต จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', 'นิด', 'Nid', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:44:51', '', NULL, '', '', '', '', '', '2025-05-09', '2025-05-28', '2025-06-04', '2025-04-29', '', 'ยังไม่ชำระ'),
(1020, '', 'PD', 'บริษัท ทีเอ็มที พร็อพเพอร์ตี้ กรุ๊ป จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', 'นิด', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 11:47:01', '', '2024-12-05', '', '', '', '', '', '2025-05-09', '2025-06-04', '2025-06-06', '2025-04-29', '', 'ยังไม่ชำระ'),
(1021, '', 'AN', 'บริษัท เซ็นทรัล โลจิสติกส์ จำกัด', '', 'พี่ใหม่', 'ฝน', 'พี่ใหม่', 'อัน', 'นิด', 'ครีม', 'Mai', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:16:27', '', NULL, '', '', '', '', '', '2025-05-06', '2025-06-03', '2025-06-06', '2025-05-24', '', 'ยังไม่ชำระ'),
(1022, '', 'PD', 'บริษัท พัทยา พาร์ค แลนด์ จำกัด', '', 'พี่ใหม่', 'พี่นุ้ย', '', 'พี่นุ้ย', 'นิด', '', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 14:21:58', '', '1899-11-29', '', '', '', '', '', '2025-05-09', NULL, '2025-06-09', '2025-04-29', '', 'ยังไม่ชำระ'),
(1023, '', 'AN', 'บริษัท ถัง หมิง กรีน เฮลท์ จำกัด', '', 'นิด', 'พี่อ้อย', '', 'เอิร์ท+ใบตอง', 'นิด', 'นิด', '', 'ใบตอง', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 10:16:48', '', NULL, '', '', '', '', '', '2025-05-06', '2025-06-03', '2025-06-06', '2025-05-23', '', 'ยังไม่ชำระ'),
(1024, '', '', 'บริษัท ทัศพล เอ็นเตอร์ไพรส์ จำกัด', '', 'นิด', 'เอิร์ธ', '', 'ฝน', 'นิด', 'นิด', 'พี่จุ๋ม', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 18:53:19', '', NULL, '', '', '', '', '', '2025-05-09', '2025-06-03', '2025-06-05', '2025-05-06', '', 'ยังไม่ชำระ'),
(1025, '', '', 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '', 'พี่ใหม่', 'พี่กิ๊ก', 'พี่นก', 'พี่นก', 'นิด', 'กันต์', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 10:14:51', '', NULL, '', '', '', '', '', '2025-05-09', '2025-06-03', '2025-06-06', NULL, '', 'ยังไม่ชำระ'),
(1026, '', 'OA', 'บริษัท เนส คอร์ปอเรชั่น (ประเทศไทย) จำกัด', '', 'พี่ใหม่', '', '', '', '', 'นิด', 'Nid', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:30:19', '', NULL, '', '', '', '', '', '2025-05-06', '2025-06-04', '2025-06-06', '2025-06-04', '', 'ยังไม่ชำระ'),
(1027, '', '', 'บริษัท ดี คอมพิวเตอร์ ซิสเต็มส์ จำกัด', '', 'พี่ใหม่', 'พี่จุ๊บ', 'พี่นก', 'พี่นก', 'นิด', 'นิด', 'Nid', 'พี่นก', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 11:54:56', '', NULL, '', '', '', '', '', '2025-05-10', '2025-06-04', '2025-06-06', NULL, '', 'ยังไม่ชำระ'),
(1028, '', '', 'บริษัท จัตุรัส ดีซายน์ จำกัด', '', 'นิด', 'ครีม', 'นิด', 'ครีม', 'นิด', '', 'Nid', 'ครีม', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 10:45:45', '', NULL, '', '', '', '', '', '2025-05-10', NULL, '2025-06-05', '2025-05-22', '', 'ยังไม่ชำระ'),
(1029, '', 'AN', 'บริษัท หลงตู จำกัด', '', 'นิด', 'ครีม', 'นิด', 'ครีม', 'นิด', 'นิด', 'นิด', 'ครีม', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 14:01:07', '', NULL, '', '', '', '', '', '2025-05-06', '2025-05-29', '2025-05-29', '2025-05-21', '', 'ยังไม่ชำระ'),
(1030, '', 'OA', 'บริษัท การบัญชี อิเล็กทรอนิกส์ จำกัด', '', 'พี่ใหม่', 'ตังเม', '', '', '', 'ครีม', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'P500002619638', 'เสร็จสิ้นแล้ว', '2025-06-09 15:05:42', '', NULL, '', '', '', '', '', '2025-05-05', '2025-06-03', '2025-06-08', '0000-00-00', '', 'ยังไม่ชำระ'),
(1031, '', 'OA', 'บริษัท สำนักงานอรอนงค์การบัญชีและสอบบัญชี จำกัด', '', 'พี่ใหม่', '', '', '', 'นิด', 'นิด', 'นิด', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '68015020381', 'เสร็จสิ้นแล้ว', '2025-06-09 16:11:40', '', NULL, '', '', '', '', '', '2025-05-05', '2025-06-03', '2025-06-09', '0000-00-00', '', 'ยังไม่ชำระ'),
(1032, '', '', 'บริษัท นายเสริญ ดีไซนน์ จำกัด', '', 'นิด', 'อัน', 'นิด', 'อัน', 'นิด', 'นิด', 'Nid', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 10:57:57', '', NULL, '', '', '', '', '', '2025-05-06', '2025-06-03', '2025-06-04', '2025-05-26', '', 'ยังไม่ชำระ'),
(1033, '', '', 'บริษัท เฉิง ซิน คอมเมอร์เชียล จำกัด ', '', 'นิด', 'เอิร์ธ', 'พี่อ้อน', 'หยก', 'นิด', 'นิด', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-03 15:03:59', '', NULL, '', '', '', '', '', '2025-05-06', '2025-06-01', '2025-06-01', '2025-05-20', '', 'ยังไม่ชำระ'),
(1034, '', 'AN', 'สมาคมการค้าภาคตะวันตกเฉียงเหนือจีนไทย', '', 'นิด', 'อัน', 'นิด', 'อัน', 'ไม่มี', 'นิด', 'ภงด.55 นิด ', 'นิด', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 14:25:48', '', NULL, '', '', '', '', '', '2025-05-21', NULL, '2025-05-21', '2025-05-20', '', 'ยังไม่ชำระ'),
(1035, '', '', 'บริษัท เบสท์ อิควิปเม้นท์ เซอร์วิส (ประเทศไทย) จำกัด', '', 'นิด', 'พี่อ้อย', 'พี่อ้อน', 'บุ๊ค', 'นิด', 'นิด', 'นิด', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-27 11:59:55', '', NULL, '', '', '', '', '', '2025-05-10', NULL, NULL, NULL, '', 'ยังไม่ชำระ'),
(1036, '', '', 'บริษัท นครหลวงเอสเตท จำกัด', '', 'โด้', 'กันต์', 'พี่ใหม่', 'อัน', 'นิด', 'นิด', 'นิด', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 11:46:36', '', NULL, '', '', '', '', '', '2025-05-11', '2025-06-01', '2025-06-01', '2025-05-24', '', 'ยังไม่ชำระ'),
(1037, '', NULL, 'บริษัท เทคนิควิทยา จำกัด ', '', 'พี่อ้อน', '', '', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-20 17:30:58', '', NULL, '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(1038, '', '', 'บริษัท อีซี่ สเปซ จำกัด', '', 'โด้', 'พี่ปู', 'พี่นก', 'พี่นก', 'นิด', 'นิด', 'นิด', 'พี่ใหม่', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 14:15:59', '', NULL, '', '', '', '', '', '2025-05-10', NULL, '2025-06-05', '2025-05-25', '', 'ยังไม่ชำระ'),
(1039, '', '', 'บริษัท สยามกิจ สตีล จำกัด', '', 'นิด', 'ครีม', '', 'ครีม', 'นิด', 'นิด', 'Nid', 'นิด', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 11:14:12', '', NULL, '', '', '', '', '', '2025-05-11', '2025-06-04', '2025-06-06', '2025-05-25', '', 'ยังไม่ชำระ'),
(1040, '', '', 'บริษัท แพรว 888 จำกัด', '', 'พี่ใหม่', 'พี่ปู', 'พี่นก', 'พี่นก', 'นิด', '', '', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 14:05:10', '', NULL, '', '', '', '', '', '2025-05-11', '2025-06-04', NULL, '2025-05-21', '', 'ยังไม่ชำระ'),
(1041, '', '', 'บริษัท พี. คอมมอนเวลธ์ จำกัด', '', 'พี่ใหม่', 'หยก', 'พี่ใหม่', 'ใบตอง', 'นิด', 'นิด', 'Nid', 'ใบตอง', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 11:29:33', '', NULL, '', '', '', '', '', '2025-05-11', '2025-06-04', '2025-06-04', '2025-05-27', '', 'ยังไม่ชำระ'),
(1042, '', '', 'บริษัท ทวีโชค เทรดดิ้ง จำกัด', '', 'นิด', 'อัน', 'นิด', 'อัน', 'นิด', 'นิด', 'Nid', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 11:49:08', '', NULL, '', '', '', '', '', '2025-05-11', '2025-06-04', '2025-06-04', '2025-05-27', '', 'ยังไม่ชำระ'),
(1043, '', '', 'บริษัท โอเวอร์แลพ อาคิเทค สตูดิโอ จำกัด', '', 'พี่ใหม่', 'ตอง&ครีม', 'นิด', 'ครีม', 'นิด', 'cream', 'Mai', 'ครีม', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 12:00:11', '', NULL, '', '', '', '', '', '2025-05-11', '2025-06-03', '2025-06-09', '2025-05-28', '', 'ยังไม่ชำระ'),
(1044, '', '', 'บริษัท ศูนย์แคด-แคมทันตกรรมทรีเอส จำกัด', '', 'พี่ใหม่', 'พี่ปู', 'พี่นก', 'พี่นก', 'นิด', 'นิด', 'Nid', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 11:58:21', '', NULL, '', '', '', '', '', '2025-05-11', '2025-06-04', '2025-06-06', '2025-05-16', '', 'ยังไม่ชำระ'),
(1045, '', '', 'บริษัท ชุ ชา คอมมอนเวลธ์ จำกัด', '', 'พี่ใหม่', 'พี่จุ๊บ', 'พี่นก', 'พี่นก', 'นิด', 'นิด', 'นิด', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 13:17:35', '', NULL, '', '', '', '', '', '2025-05-11', '2025-06-04', '2025-06-05', '2025-06-02', '', 'ยังไม่ชำระ'),
(1046, '', '', 'บริษัท ทีไนน์ สตูดิโอ จำกัด', '', 'นิด', 'พี่อ้อย', '', 'บุ๊ค', 'นิด', 'นิด', 'Nid', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 10:37:08', '', '0000-00-00', '', '', '', '', '', '2025-05-11', '2025-06-01', '2025-06-09', '2025-05-21', '', 'ยังไม่ชำระ'),
(1047, '', '', 'บริษัท เอส.เค.เอวี. ดีไซน์ จำกัด', '', 'พี่ใหม่', 'โก้', 'ใหม่', 'พี่อ้อน', 'นิด', 'นิด', 'Nid', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 10:44:04', '', NULL, '', '', '', '', '', NULL, '2025-06-04', '2025-06-08', '2025-06-03', '', 'ยังไม่ชำระ'),
(1048, '', '', 'บริษัท บางกอกโลหะกิจเครื่องเหล็กเครื่องมือ จำกัด', '', 'โด้', 'โด้', 'พี่กื้อ', 'พี่กื้อ', 'นิด', 'นิด', 'นิด', 'พี่กื้อ', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 13:32:15', '', NULL, '', '', '', '', '', '2025-05-11', '2025-05-28', '2025-05-28', NULL, '', 'ยังไม่ชำระ'),
(1049, '', '', 'บริษัท เมโดร่า เอ็นเตอร์ไพรส์ จำกัด (ชื่อเดิม บจก.ควิก แน็ป ดีเวลลอปเม้นท์)', '', 'นิด', 'อัน', 'นิด', 'อัน', 'นิด', 'นิด', 'Nid', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 11:31:06', '', NULL, '', '', '', '', '', '2025-05-09', '2025-06-04', '2025-06-04', '2025-05-22', '', 'ยังไม่ชำระ'),
(1050, '', '', 'บริษัท บ้านพลูหลวงโอสถ จำกัด', '', 'โด้', 'โด้', 'โด้', 'โด้+พี่อ้อน', 'นิด', 'นิด', 'Mai', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:18:51', '', NULL, '', '', '', '', '', NULL, '2025-06-04', '2025-06-06', '2025-06-03', '', 'ยังไม่ชำระ'),
(1051, '', '', 'บริษัท ไฮ่ไถ้ นิว เอนเนอร์จี (ประเทศไทย)', '', 'พี่อ้อน', 'อัน', 'นิด', 'อัน', 'นิด', 'นิด', 'Nid', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 10:28:32', '', NULL, '', '', '', '', '', '2025-05-12', '2025-06-04', '2025-06-06', NULL, '', 'ยังไม่ชำระ'),
(1052, '', '', 'บริษัท ปทุมเฟล็กซ์ แพ็คเกจจิ้ง จำกัด', '', 'โด้', 'โด้', '', 'พี่นุ้ย', 'นิด', 'ืnid', 'นิด', 'พี่ใหม่', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'P500002511059', 'เสร็จสิ้นแล้ว', '2025-06-09 15:09:43', '', NULL, '', '', '', '', '', '2025-06-03', '2025-06-03', '2025-06-04', '2025-05-24', '', 'ยังไม่ชำระ'),
(1053, '', '', 'บริษัท บัวทองวัฒนาอุตสาหกรรมฝาขวด จำกัด', '', 'โด้', 'โด้', 'โด้', 'โด้', 'นิด', 'นิด', 'นิด', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 17:58:11', '', NULL, '', '', '', '', '', NULL, '2025-06-04', '2025-06-05', '2025-06-03', '', 'ยังไม่ชำระ'),
(1054, '', '', 'บริษัท เค.เอส.โลหะการพิมพ์ จำกัด', '', 'โด้', 'โด้', 'โด้', 'พี่นุ้ย', 'นิด', 'นิด', 'นิด', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 16:07:24', '', NULL, '', '', '', '', '', NULL, '2025-06-04', '2025-06-05', '2025-05-31', '', 'ยังไม่ชำระ'),
(1055, '', '', 'บริษัท หลี่ เหริน จำกัด', '', 'นิด', 'ครีม', '', 'ครีม', 'นิด', 'นิด', 'Nid', 'ครีม', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 11:22:28', '', NULL, '', '', '', '', '', '2025-05-12', NULL, '2025-06-06', '2025-05-24', '', 'ยังไม่ชำระ'),
(1056, '', '', 'บริษัท แจนนี่ เฮ้าส์ ', '', 'พี่ใหม่', 'ก้อง', '', 'ก้อง', 'นิด', 'ืnid', 'Mai', 'ก้อง', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:38:21', '', NULL, '', '', '', '', '', '2025-05-12', '2025-06-03', '2025-06-06', '2025-05-28', '', 'ยังไม่ชำระ'),
(1057, '', '', 'ห้างหุ้นส่วนจำกัด บัวทองวัฒนาอุตสาหกรรม', '', 'โด้', 'โด้', 'โด้', 'พี่นุ้ย', 'ไม่มี', 'นิด', 'นิด', 'อัน', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-05 15:38:09', '', NULL, '', '', '', '', '', NULL, '2025-06-04', '2025-06-05', '2025-06-03', '', 'ยังไม่ชำระ'),
(1060, '', 'AD', 'บริษัท เอี่ยมสกุลรัตน์ จำกัด', '', 'พี่อ้อน', 'ลูกค้า', 'พี่อ้อน', 'เอิร์ท / มิ้น', 'CL', '', '', 'มิ้น', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '1899-11-29', 'เสร็จสิ้นแล้ว', '1899-11-29', 'เสร็จสิ้นแล้ว', '1899-11-29', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '', 'เสร็จสิ้นแล้ว', '2025-06-16 17:00:01', '', '0000-00-00', 'TTL-INV202505011', 'RE-TTL202506009', '-ไม่มี-', '-ไม่มี-', 'http://192.168.0.158:3000/uploads/1750067984468-Payment.pdf', '1899-11-29', '1899-11-29', '1899-11-29', '2025-05-18', '', 'ชำระแล้ว'),
(1061, '', 'AD', 'บริษัท เค การเกษตร จำกัด', '', 'พี่อ้อน', '', 'พี่อ้อน', '', 'CL', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '', 'เสร็จสิ้นแล้ว', '2025-06-16 17:02:42', '', NULL, 'TTL-INV202505012', 'RE-TTL202506010', '-ไม่มี-', '-ไม่มี-', '', '0000-00-00', '0000-00-00', '0000-00-00', '2025-05-15', 'http://192.168.0.158:3000/uploads/1750068107370-Payment.pdf', 'ชำระแล้ว'),
(1062, '', 'AD', 'บริษัท แม่โขง อินเตอร์เทรด จำกัด', '0105547093849', 'พี่อ้อน', 'ลูกค้า', 'พี่อ้อน', 'มิ้น', 'CL', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '', 'เสร็จสิ้นแล้ว', '2025-06-16 17:07:41', 'TTL-INV202505013', NULL, 'TTL-INV202505013', 'RE-TTL202506011', '-ไม่มี-', '-ไม่มี-', '', '0000-00-00', '0000-00-00', '0000-00-00', '2025-05-18', 'http://192.168.0.158:3000/uploads/1750068319422-Payment.pdf', 'ชำระแล้ว'),
(1063, '', 'AD', 'บริษัท ลำปางฟู้ดมาร์เก็ตติ้ง จำกัด', '0105547159947', 'พี่อ้อน', 'ลูกค้า', 'พี่อ้อน', 'เอิร์ท', 'CL', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', '0000-00-00', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '', 'เสร็จสิ้นแล้ว', '2025-06-16 17:09:43', '', NULL, 'TTL-INV202505010', 'RE-TTL202506012', '-ไม่มี-', '-ไม่มี-', '', '0000-00-00', '0000-00-00', '0000-00-00', '2025-05-15', 'http://192.168.0.158:3000/uploads/1750068513994-Payment.pdf', 'ชำระแล้ว'),
(1064, '', 'AD', 'ห้างหุ้นส่วนจำกัด โยโต ซัพพลาย', '0103550035542', 'พี่อ้อน', 'ลูกค้า', 'พี่อ้อน', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-28 14:18:17', '', NULL, '', '', '', '', '', NULL, NULL, NULL, '2025-05-16', '', 'ยังไม่ชำระ'),
(1065, '', 'AD', 'บริษัท ทรัพย์ริมวัง จำกัด', '0105560214557', 'พี่อ้อน', 'ลูกค้า', 'พี่อ้อน', 'ใบตอง', 'CL', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '1899-11-29', 'เสร็จสิ้นแล้ว', '1899-11-29', 'เสร็จสิ้นแล้ว', '1899-11-29', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', '', 'เสร็จสิ้นแล้ว', '2025-06-16 17:14:30', '', NULL, 'TTL-INV202505014', 'RE-TTL202506013', '-ไม่มี-', '-ไม่มี-', '', '1899-11-29', '1899-11-29', '1899-11-29', '2025-05-14', 'http://192.168.0.158:3000/uploads/1750068716080-Payment.pdf', 'ชำระแล้ว'),
(1067, '', 'AD', 'บริษัท บ้านเนินปาย จำกัด', '', 'พี่อ้อน', 'ลูกค้า', 'พี่อ้อน', 'หยก', 'CL', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-04 15:19:38', 'TTL-INV202505005', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, '2025-05-16', '', 'ยังไม่ชำระ'),
(1068, '', 'AD', 'บริษัท วีพี เทค จำกัด', '', 'โด้', 'ลูกค้า', 'พี่อ้อน', 'นุ้ย', 'CL', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-04 15:19:45', 'TTL-INV202505016', '0000-00-00', 'TTL-INV202505016', '', '', '', '', NULL, NULL, NULL, '2025-05-16', '', 'ยังไม่ชำระ'),
(1069, '', 'PD', 'บริษัท สยามกรุงเทพ จำกัด', '', 'โด้', 'ลูกค้า', 'พี่อ้อน/ก้อง', 'ใบตอง', 'นิด', '', 'Nid', 'ใบตอง', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:34:23', '', '0000-00-00', '', '', '', '', '', '2025-05-10', NULL, '2025-06-06', '2025-05-22', '', 'ยังไม่ชำระ'),
(1070, '', 'AD', 'บริษัท กรุงเทพหินทราย จำกัด', '', 'โด้', 'ลูกค้า', 'พี่อ้อน/ก้อง', 'ใบตอง', 'นิด', '', 'Nid', 'ใบตอง', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 11:51:13', '', '0000-00-00', '', '', '', '', '', '2025-06-03', NULL, '2025-06-06', '2025-05-22', '', 'ยังไม่ชำระ'),
(1071, '', 'AD', 'บริษัท ฟอร์จูนปั้นจั่น จำกัด', '', 'โด้', 'ลูกค้า', 'พี่อ้อน', 'เอิร์ท', 'CL', '', '', 'เอิร์ท', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-04 15:19:59', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, NULL, '', 'ยังไม่ชำระ'),
(1072, '', 'AD', 'ห้างหุ้นส่วนจำกัด ไทยสวอลโล่ เทรดดิ้ง', '', 'โด้', '', '', 'โก้', 'CL', 'นิด', 'ลูกค้ายื่นเอง', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-29 10:14:37', '', '1899-11-29', '', '', '', '', '', NULL, '2025-05-28', NULL, '2025-05-19', '', 'ยังไม่ชำระ'),
(1073, '', 'AD', 'บริษัท หลิวเจริญ จำกัด', '', 'โด้', 'ลูกค้า', 'พี่อ้อน', 'ใบตอง', 'CL', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-04 15:20:07', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, '2025-05-19', '', 'ยังไม่ชำระ'),
(1074, '', 'AD', 'บริษัท เวเลอร์ เฮลธ์ จำกัด', '', 'โด้', 'ลูกค้า', 'พี่อ้อน', 'เอิร์ท', 'CL', 'CL', 'CL', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-28 18:21:38', '', '1899-11-29', '', '', '', '', '', NULL, NULL, NULL, NULL, '', 'ยังไม่ชำระ'),
(1075, '', 'AD', 'บริษัท เวเลอร์ เมด เอเยนซี่ จำกัด', '', 'โด้', 'ลูกค้า', 'พี่อ้อน', 'ครีม', 'CL', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-04 15:20:15', 'TTL-INV202505008', '1899-11-29', '', '', '', '', '', NULL, NULL, NULL, '2025-05-16', '', 'ยังไม่ชำระ'),
(1076, '', 'AD', 'บริษัท เวเลอร์ โฮลดิ้ง จำกัด', '', 'โด้', '', 'พี่อ้อน', 'ฝน', 'CL', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-04 15:20:24', 'TTL-INV202505006', '1899-11-29', '', '', '', '', '', NULL, NULL, NULL, '2025-05-16', '', 'ยังไม่ชำระ'),
(1077, '', 'AD', 'บริษัท เวเลอร์ คลินิก จำกัด', '', 'โด้', 'ลูกค้า', 'พี่อ้อน', 'อัน', 'CL', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-04 15:20:33', 'TTL-INV202505007', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, '2025-05-16', '', 'ยังไม่ชำระ'),
(1078, '', 'AD', 'สำนักงานกองทุนสนับสนุนการสร้างเสริมสุขภาพ (Thaihealth)', '', 'โด้', '', 'พี่อ้อน', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-21 13:50:53', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(1079, '', 'AD', 'บริษัท ไทยแมนลี่ จำกัด', '', 'โด้', 'ลูกค้า', 'พี่อ้อน', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-21 13:51:45', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(1080, '', 'AD', 'บริษัท อินโนสเปซ (ประเทศไทย) จำกัด', '', 'โด้', '', 'พี่อ้อน', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-21 13:51:20', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(1081, '', 'AD', 'บริษัท แบงค๊อก ไฮกิ้ง โค จำกัด', '', 'โด้', 'ลูกค้า', 'พี่อ้อน', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-21 13:52:16', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(1082, '', 'AD', 'สภาทนายความ ในพระรบมราชูปถัมภ์', '', 'โด้', 'ลูกค้า', 'พี่อ้อน', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-21 13:52:30', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(1083, '', 'AD', 'กองทุนช่วยเหลือประชาชนทางกฎหมาย', '', 'โด้', 'ลูกค้า', 'พี่อ้อน', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-21 13:53:16', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(1084, '', 'AD', 'ฌาปณกิจ สภาทนายความ', '', 'โด้', '', 'พี่อ้อน', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-21 13:52:36', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(1085, '', 'AD', 'ศูนย์กิจการสร้างสุข (SOOK Enterprise)', '', 'โด้', '', 'พี่อ้อน', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-21 13:53:36', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(1086, '', 'AD', 'Thaihealth สำนักงานกองทุนสนับสนุนการสร้างเสริมสุขภาพ', '', 'โด้', '', 'พี่อ้อน', '', 'CL', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-04 15:22:16', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, '2025-05-16', '', 'ยังไม่ชำระ'),
(1087, '', 'AD', 'โครงการรับทุน สสส.  (Y2567  17 โครง )', '', 'โด้', '', 'พี่อ้อน', '', '', '', '', '', 'ยังไม่เสร็จ', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'กำลังดำเนินการ', '2025-05-21 13:54:38', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(1088, '', 'AD', ' กองทุน World bank', '', '', '', '', 'มิ้น', '', '', '', 'มิ้น', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-22 18:45:36', '', '1899-11-29', '', '', '', '', '', NULL, NULL, NULL, '2025-05-21', NULL, 'ยังไม่ชำระ'),
(1090, '', 'AD', 'บริษัท ธนภณ2515 โปรดัคท์ จำกัด', '', 'โด้', 'ลูกค้า', 'พี่อ้อน', '', '', '', '', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-28 14:18:46', '', '0000-00-00', '', '', '', '', '', NULL, NULL, NULL, '2025-05-16', '', 'ยังไม่ชำระ'),
(1091, '', 'AD', 'ห้างหุ้นส่วนจำกัด ซันชายน์เปเปอร์ทิ้ว', '', '', '', '', '', '', 'นิด', 'นิด', '', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-05-23 11:59:20', '', '0000-00-00', 'TTL-INV202505003', '', 'IN-ORT202505001', '', '', NULL, NULL, NULL, NULL, NULL, 'ยังไม่ชำระ'),
(1092, '', 'AD', 'บริษัท อุตสาหกรรมยูเนี่ยนเปเปอร์ทิ้ว จำกัด', '', '', '', 'พี่กิ๊ก', 'พี่นุ้ย', '', 'นิด', 'Nid', 'พี่ใหม่', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 10:53:25', '', NULL, '', '', '', '', '', NULL, '2025-06-04', '2025-06-06', '2025-05-25', '', 'ยังไม่ชำระ'),
(1101, NULL, '', 'บริษัท รุ่งอรุณ เคหะภัณฑ์ จำกัด', '', 'เอิร์ธ', 'เอิร์ธ', 'พี่อ้อน', 'เอิร์ท', 'CL', 'นิด', 'Nid', 'เอิร์ท', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', 'เสร็จสิ้นแล้ว', NULL, 'เสร็จสิ้นแล้ว', '2025-06-09 13:41:17', '', NULL, '', '', '', '', '', '2025-05-09', '2025-06-04', '2025-06-04', '2025-05-30', '', 'ยังไม่ชำระ');

-- --------------------------------------------------------

--
-- Table structure for table `line_messages`
--

CREATE TABLE `line_messages` (
  `id` int(11) NOT NULL,
  `user_id` varchar(64) DEFAULT NULL,
  `message_type` enum('text','image','file','audio') NOT NULL,
  `text` text DEFAULT NULL,
  `file_path` varchar(255) DEFAULT NULL,
  `timestamp` datetime DEFAULT NULL,
  `direction` enum('in','out') NOT NULL,
  `reply_token` varchar(255) DEFAULT NULL,
  `status` enum('received','read','responded') DEFAULT 'received',
  `created_at` datetime DEFAULT current_timestamp(),
  `is_read` tinyint(1) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `line_messages`
--

INSERT INTO `line_messages` (`id`, `user_id`, `message_type`, `text`, `file_path`, `timestamp`, `direction`, `reply_token`, `status`, `created_at`, `is_read`) VALUES
(1, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'You', NULL, '2025-06-03 10:35:52', 'in', 'd98126436e7842e6b60224a995557eda', 'received', '2025-06-03 10:35:52', 1),
(2, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เก็บข้อความ', NULL, '2025-06-03 10:38:45', 'in', 'b254642cf8404bf7b00efa77fd2d834a', 'received', '2025-06-03 10:38:45', 1),
(3, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ทดสอบ', NULL, '2025-06-03 10:42:16', 'in', '322860010f7e4c70b49e13d55c32436d', 'received', '2025-06-03 10:42:15', 1),
(4, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'image', NULL, '/uploads/563866861713490211.jpg', '2025-06-03 10:42:24', 'in', 'feebda9523ab413fbffce7e11d4ffde0', 'received', '2025-06-03 10:42:25', 1),
(5, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'Check', NULL, '2025-06-03 11:23:24', 'in', 'c539386fa38b464ab64c2b4b717e231e', 'received', '2025-06-03 11:23:25', 1),
(6, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'asdasd', NULL, '2025-06-03 11:23:35', 'out', NULL, 'received', '2025-06-03 11:23:35', 0),
(7, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'โห', NULL, '2025-06-03 11:35:06', 'in', '038e5cba5d9c49f78272053199cc99dd', 'received', '2025-06-03 11:35:06', 1),
(8, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', '', NULL, NULL, '2025-06-03 11:35:18', 'in', 'a46891d3a1fe4ba0bd1073c9e96dd0f9', 'received', '2025-06-03 11:35:18', 1),
(9, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เชค', NULL, '2025-06-03 11:35:40', 'in', '7d31f4c02a4346a188ada369ccd4a2f5', 'received', '2025-06-03 11:35:40', 1),
(10, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เทส', NULL, '2025-06-03 11:46:31', 'in', '2d1abb3190b2455098ffbbf68f07ab50', 'received', '2025-06-03 11:46:31', 1),
(11, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'สุดยอด', NULL, '2025-06-03 11:46:43', 'in', '872a8a31ebe54946a46624522bbf4f6b', 'received', '2025-06-03 11:46:43', 1),
(12, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เทส', NULL, '2025-06-03 12:03:41', 'out', NULL, 'received', '2025-06-03 12:03:41', 0),
(13, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'file', NULL, '/uploads/aa86a1bf802b16f50256cd12a9003680.pdf', '2025-06-03 12:19:33', 'out', NULL, 'received', '2025-06-03 12:19:33', 0),
(14, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'image', NULL, '/uploads/71057dbac9d26ed7fe1cf4c2fded894f.png', '2025-06-03 12:21:41', 'out', NULL, 'received', '2025-06-03 12:21:41', 0),
(15, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'อ่าน', NULL, '2025-06-03 13:11:08', 'in', '0494d4e710dd42d1abbfb1ee7ed994cb', 'received', '2025-06-03 13:11:08', 1),
(16, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'T', NULL, '2025-06-03 13:31:05', 'in', 'a4db34da2e3348a8a4f8357404ddc4eb', 'received', '2025-06-03 13:31:05', 1),
(17, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'Check', NULL, '2025-06-03 13:36:18', 'in', 'd0dd02c596a949f9bb41231c6c0a2454', 'received', '2025-06-03 13:36:18', 1),
(18, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', '0', NULL, '2025-06-03 13:39:08', 'in', 'e84ca5082f8046d5b8da6ae5925604d0', 'received', '2025-06-03 13:39:08', 1),
(19, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', '0', NULL, '2025-06-03 13:41:48', 'in', 'f3d4c566d6944fb1bab15dc2d61e4f2c', 'received', '2025-06-03 13:41:48', 1),
(20, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', '0', NULL, '2025-06-03 13:44:47', 'in', 'c04671f6632c44e49c7912bb04524ea6', 'received', '2025-06-03 13:44:47', 1),
(21, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', '0', NULL, '2025-06-03 13:45:14', 'in', '02846ac93055444382b046c98ea4e84a', 'received', '2025-06-03 13:45:14', 1),
(22, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'P', NULL, '2025-06-03 13:52:58', 'in', '331998fcaf894908b29b0ae5b3f62bf2', 'received', '2025-06-03 13:52:58', 1),
(23, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'รู้แล้ว', NULL, '2025-06-03 13:53:17', 'out', NULL, 'received', '2025-06-03 13:53:17', 1),
(24, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'อ้าว', NULL, '2025-06-03 13:53:28', 'out', NULL, 'received', '2025-06-03 13:53:28', 1),
(25, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ห๊ะ', NULL, '2025-06-03 13:53:44', 'out', NULL, 'received', '2025-06-03 13:53:44', 1),
(26, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'check', NULL, '2025-06-03 13:55:12', 'out', NULL, 'received', '2025-06-03 13:55:12', 1),
(27, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'Check', NULL, '2025-06-03 13:59:02', 'in', 'ab21b14e5d444c4182a9f5395399ea6d', 'received', '2025-06-03 13:59:02', 1),
(28, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'dd', NULL, '2025-06-03 13:59:48', 'out', NULL, 'received', '2025-06-03 13:59:48', 1),
(29, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'dd', NULL, '2025-06-03 14:00:00', 'out', NULL, 'received', '2025-06-03 14:00:00', 1),
(30, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'กร', NULL, '2025-06-03 14:08:38', 'in', '1f7ba7d7119e44e6a7b5a2c39219daaf', 'received', '2025-06-03 14:08:39', 1),
(31, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'wow', NULL, '2025-06-03 14:09:28', 'out', NULL, 'received', '2025-06-03 14:09:28', 1),
(32, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ช', NULL, '2025-06-03 14:09:38', 'in', '190b903f52454726affa995397a1dfb0', 'received', '2025-06-03 14:09:39', 1),
(33, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ช', NULL, '2025-06-03 14:09:55', 'in', '856f5c9450a3419b87ef04957d28d07f', 'received', '2025-06-03 14:09:55', 1),
(34, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ช', NULL, '2025-06-03 14:11:28', 'in', '43cf93f3abd14209bc2798a239ddb6a6', 'received', '2025-06-03 14:11:27', 1),
(35, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ชช', NULL, '2025-06-03 14:11:34', 'in', '5e54f4ccb9c749acaccc434663afb64c', 'received', '2025-06-03 14:11:34', 1),
(36, 'U4aba230814d0639f9340c050d9dcc09c', 'text', 'ช', NULL, '2025-06-03 14:13:59', 'in', '4697f240eb14430a8d6e62291448ed93', 'received', '2025-06-03 14:13:59', 1),
(37, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ด', NULL, '2025-06-03 14:16:15', 'in', '8ab91fc7eebf4098956ccf74a0da7e4e', 'received', '2025-06-03 14:16:15', 1),
(38, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ร', NULL, '2025-06-03 14:17:26', 'in', '1130266dbeaf4bf08e908f351047918b', 'received', '2025-06-03 14:17:26', 1),
(39, 'U4aba230814d0639f9340c050d9dcc09c', 'text', 'ก', NULL, '2025-06-03 14:17:46', 'in', '1bfbb20a246c4fef9537c42279f3170f', 'received', '2025-06-03 14:17:46', 1),
(40, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ร', NULL, '2025-06-03 14:18:03', 'in', '951190e296284497a51c5ec1f429a1c7', 'received', '2025-06-03 14:18:03', 1),
(41, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ลล', NULL, '2025-06-03 14:22:13', 'in', '6ef106ad040b467089caf77cc31d184e', 'received', '2025-06-03 14:22:14', 1),
(42, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ก้าเกเ', NULL, '2025-06-03 14:23:08', 'in', 'bd65b5b8dd5e4bc6bbc17844e3aa6583', 'received', '2025-06-03 14:23:08', 1),
(43, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'sadas', NULL, '2025-06-03 14:23:34', 'out', NULL, 'received', '2025-06-03 14:23:34', 1),
(44, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'sdsd', NULL, '2025-06-03 14:30:12', 'out', NULL, 'received', '2025-06-03 14:30:12', 1),
(45, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'haha', NULL, '2025-06-03 14:30:19', 'out', NULL, 'received', '2025-06-03 14:30:19', 1),
(46, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ส่ง', NULL, '2025-06-03 14:31:24', 'out', NULL, 'received', '2025-06-03 14:31:24', 1),
(47, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'กกด', NULL, '2025-06-03 14:31:28', 'in', '5d0b625c7df64911aa7f2e53e4ba4c56', 'received', '2025-06-03 14:31:28', 1),
(48, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ร', NULL, '2025-06-03 14:31:40', 'in', 'e829367e72a94abea385bdd12266fc2b', 'received', '2025-06-03 14:31:40', 1),
(49, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ก', NULL, '2025-06-03 14:33:10', 'in', 'bf84354c97fc44bf9fff3f48e17ea585', 'received', '2025-06-03 14:33:11', 1),
(50, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ก', NULL, '2025-06-03 14:33:18', 'in', '5bb5a76325c04cfd84f5b99bb95dfe0e', 'received', '2025-06-03 14:33:18', 1),
(51, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ค', NULL, '2025-06-03 14:34:11', 'in', '71fc901d81454e59af1b6dc258360d05', 'received', '2025-06-03 14:34:12', 1),
(52, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ทดสอบ', NULL, '2025-06-03 14:35:13', 'out', NULL, 'received', '2025-06-03 14:35:13', 1),
(53, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ค', NULL, '2025-06-03 14:35:18', 'in', 'f4b102492a9346b2923e1b64b5ab1973', 'received', '2025-06-03 14:35:18', 1),
(54, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ค', NULL, '2025-06-03 14:35:34', 'in', 'c483b9824e584a749136b1fa7a226a06', 'received', '2025-06-03 14:35:34', 1),
(55, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ค', NULL, '2025-06-03 14:35:42', 'in', 'fca7cdf1a38e40a394f74c24f2208967', 'received', '2025-06-03 14:35:42', 1),
(56, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ต', NULL, '2025-06-03 14:36:16', 'in', 'b9f885fdb6844f2c928133c5f0e8f5cd', 'received', '2025-06-03 14:36:16', 1),
(57, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ด', NULL, '2025-06-03 14:36:26', 'in', '53ba724c0ab343d297242f4e2202041d', 'received', '2025-06-03 14:36:26', 1),
(58, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ค', NULL, '2025-06-03 14:36:34', 'in', '99f068e157d94cadbd28b84a4bfe81c9', 'received', '2025-06-03 14:36:34', 1),
(59, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ถ', NULL, '2025-06-03 14:36:41', 'in', '5abd7e8c9c454582839831cf29be4ac9', 'received', '2025-06-03 14:36:41', 1),
(60, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'จ', NULL, '2025-06-03 14:36:59', 'in', '878ab2523d054c4eb7e78d579e633021', 'received', '2025-06-03 14:36:59', 1),
(61, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ค', NULL, '2025-06-03 14:37:28', 'in', '88495de37b964a2983777caec86f7cea', 'received', '2025-06-03 14:37:27', 1),
(62, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ต', NULL, '2025-06-03 14:40:09', 'in', 'e5f1110c93904001b3a40b4d615eba86', 'received', '2025-06-03 14:40:09', 1),
(63, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 's', NULL, '2025-06-03 14:40:16', 'out', NULL, 'received', '2025-06-03 14:40:16', 1),
(64, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ล', NULL, '2025-06-03 14:40:33', 'in', '7a3514594d6c4cbca396ed97c97fa3d1', 'received', '2025-06-03 14:40:33', 1),
(65, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ช่าย', NULL, '2025-06-03 14:40:50', 'out', NULL, 'received', '2025-06-03 14:40:50', 1),
(66, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ช่าย', NULL, '2025-06-03 14:41:17', 'out', NULL, 'received', '2025-06-03 14:41:17', 1),
(67, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'จจจ', NULL, '2025-06-03 14:41:30', 'in', 'c42d3c4cac2d4cb6bdb465a360b12180', 'received', '2025-06-03 14:41:30', 1),
(68, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ลล', NULL, '2025-06-03 14:41:47', 'in', 'd83e0d7060504d7cb279cffd7ed1719d', 'received', '2025-06-03 14:41:47', 1),
(69, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ช', NULL, '2025-06-03 14:45:03', 'in', 'a79e782e0d654429876f546100567aa9', 'received', '2025-06-03 14:45:03', 1),
(70, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ช', NULL, '2025-06-03 14:45:20', 'in', 'e732862e71db49bb8809fc079e98f1ee', 'received', '2025-06-03 14:45:20', 1),
(71, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'image', NULL, '/uploads/b4152acc63dc083ce0f28f35bdbd0f91.png', '2025-06-03 14:51:11', 'out', NULL, 'received', '2025-06-03 14:51:11', 1),
(72, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'Check', NULL, '2025-06-03 14:57:15', 'out', NULL, 'received', '2025-06-03 14:57:15', 1),
(73, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ออ', NULL, '2025-06-03 14:57:34', 'in', 'feb7e28a15fb4c168ff9e48d0cca3857', 'received', '2025-06-03 14:57:34', 1),
(74, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'Vv', NULL, '2025-06-03 14:57:47', 'out', NULL, 'received', '2025-06-03 14:57:47', 1),
(75, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ลล', NULL, '2025-06-03 14:57:54', 'in', '2472f9f8f2b44eaabb1dbb340dac8bed', 'received', '2025-06-03 14:57:54', 1),
(76, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ำกก', NULL, '2025-06-03 15:19:21', 'out', NULL, 'received', '2025-06-03 15:19:21', 1),
(77, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ใสสส', NULL, '2025-06-03 15:19:36', 'out', NULL, 'received', '2025-06-03 15:19:36', 1),
(78, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เข็ค', NULL, '2025-06-03 15:54:59', 'out', NULL, 'received', '2025-06-03 15:54:59', 1),
(79, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ทดสอบ', NULL, '2025-06-03 16:02:13', 'out', NULL, 'received', '2025-06-03 16:02:13', 1),
(80, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'Checj', NULL, '2025-06-03 16:03:01', 'in', '8a09e0f27ce74dd98307c0ec9a27ad15', 'received', '2025-06-03 16:03:02', 1),
(81, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'Hello', NULL, '2025-06-03 16:03:09', 'in', '7b0c0bddb0bb4a1aaced1a38afb236a8', 'received', '2025-06-03 16:03:10', 1),
(82, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'image', NULL, '/uploads/25f91056b149e4728e5b037e3d3aaedc.png', '2025-06-03 16:07:32', 'out', NULL, 'received', '2025-06-03 16:07:32', 1),
(83, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'file', NULL, '/uploads/563900218040123617.pdf', '2025-06-03 16:13:46', 'in', '72595eb385ca4041b9a145bb294ef7d3', 'received', '2025-06-03 16:13:47', 1),
(84, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'อาโล', NULL, '2025-06-03 16:18:00', 'in', '45a3a03ddd0a41859b597ffa6f1d04e6', 'received', '2025-06-03 16:18:00', 1),
(85, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'อาโล', NULL, '2025-06-03 16:18:34', 'in', '973a0cef8a1d44b5aa5686a0d99f94a3', 'received', '2025-06-03 16:18:34', 1),
(86, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'รร', NULL, '2025-06-03 16:18:45', 'in', 'a075507fc12e425a8a1549ea60cf7f58', 'received', '2025-06-03 16:18:45', 1),
(87, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'อาโล', NULL, '2025-06-03 16:19:01', 'in', 'f91427fd56a740fea6ea4fe41bf0b99c', 'received', '2025-06-03 16:19:01', 1),
(88, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'อาโล', NULL, '2025-06-03 16:19:12', 'in', '17866c06324346369e5a4ad11e93fa2b', 'received', '2025-06-03 16:19:12', 1),
(89, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'อาโล', NULL, '2025-06-03 16:19:40', 'in', 'c6ccae2c6799471eabffd1804defd574', 'received', '2025-06-03 16:19:40', 1),
(90, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'image', NULL, '/uploads/563900835995320457.jpg', '2025-06-03 16:19:54', 'in', 'dabb0816e96a44e59af93a4ac457665e', 'received', '2025-06-03 16:19:54', 1),
(91, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'นน', NULL, '2025-06-03 16:22:14', 'in', 'ac7c0bac5856423b9939e564cb91f097', 'received', '2025-06-03 16:22:15', 1),
(92, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ดด', NULL, '2025-06-03 16:22:35', 'in', '34e9a83b3c0f43eb96298075c8f0f583', 'received', '2025-06-03 16:22:35', 1),
(93, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ล', NULL, '2025-06-03 16:22:58', 'in', 'b39ffb63166744569520b3bbc9fb44ac', 'received', '2025-06-03 16:22:58', 1),
(94, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'นน', NULL, '2025-06-03 16:26:00', 'in', '11d00deb619b415fa6e8a9d9f072aacf', 'received', '2025-06-03 16:26:00', 1),
(95, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'f', NULL, '2025-06-04 09:00:10', 'out', NULL, 'received', '2025-06-04 09:00:10', 1),
(96, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'Test', NULL, '2025-06-04 09:26:58', 'out', NULL, 'received', '2025-06-04 09:26:58', 1),
(97, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ทดสอบ', NULL, '2025-06-04 11:15:38', 'out', NULL, 'received', '2025-06-04 11:15:38', 0),
(98, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'กก', NULL, '2025-06-04 11:19:19', 'out', NULL, 'received', '2025-06-04 11:19:19', 0),
(99, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ฟหก', NULL, '2025-06-04 11:24:24', 'out', NULL, 'received', '2025-06-04 11:24:24', 0),
(100, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'วว', NULL, '2025-06-04 11:30:45', 'out', NULL, 'received', '2025-06-04 11:30:45', 0),
(101, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', ';;', NULL, '2025-06-04 11:34:54', 'out', NULL, 'received', '2025-06-04 11:34:54', 0),
(102, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'dd', NULL, '2025-06-04 11:38:36', 'out', NULL, 'received', '2025-06-04 11:38:36', 0),
(103, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'น', NULL, '2025-06-04 11:41:04', 'in', 'e3de3755d1ba4cd8a439512dd8d27552', 'received', '2025-06-04 11:41:06', 1),
(104, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'image', NULL, '/uploads/564017751782851092.jpg', '2025-06-04 11:41:21', 'in', '5fac119d0ed54755a80b8317f2f87971', 'received', '2025-06-04 11:41:23', 1),
(105, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'asd', NULL, '2025-06-04 11:41:35', 'out', NULL, 'received', '2025-06-04 11:41:35', 0),
(106, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'file', NULL, '/uploads/74553a252cf26a832d3c312a46e41246.zip', '2025-06-04 13:21:36', 'out', NULL, 'received', '2025-06-04 13:21:36', 0),
(107, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'image', NULL, '/uploads/58d4b006d7b25674729b6b530ccbcc6f.png', '2025-06-04 15:54:49', 'out', NULL, 'received', '2025-06-04 15:54:49', 0),
(108, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'Check', NULL, '2025-06-04 16:33:33', 'out', NULL, 'received', '2025-06-04 16:33:33', 0),
(109, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ยบบ', NULL, '2025-06-04 16:33:52', 'in', 'faf90136e4fd4f708ef3c74bf77c30ad', 'received', '2025-06-04 16:33:54', 1),
(110, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'หหห', NULL, '2025-06-04 16:34:39', 'in', '317333cb625e4e4f89f4ff0959fceb21', 'received', '2025-06-04 16:34:51', 1),
(111, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เชค', NULL, '2025-06-04 16:35:12', 'in', '54a01ba659134aa78c4f3a967bfb7834', 'received', '2025-06-04 16:35:13', 1),
(112, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', '', NULL, NULL, '2025-06-04 16:43:51', 'in', '6b09c223183b489c97f4ecc9b50bce1f', 'received', '2025-06-04 16:43:53', 1),
(113, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'โหลๆ', NULL, '2025-06-04 16:44:08', 'in', 'b7102cbb6f054e27a5a1b38b713d1e59', 'received', '2025-06-04 16:44:10', 1),
(114, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เช็ค', NULL, '2025-06-04 16:44:16', 'in', '7b159fe3e3024cdd8c176e10c60f5929', 'received', '2025-06-04 16:44:17', 1),
(115, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เชค', NULL, '2025-06-04 16:44:32', 'in', '94ee221ce3eb47f48b2f1a1a12e8090e', 'received', '2025-06-04 16:44:34', 1),
(116, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'าา', NULL, '2025-06-04 16:44:49', 'in', 'e5023d0a5ab94dfea0fb88b895357c7d', 'received', '2025-06-04 16:44:50', 1),
(117, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เช็ค', NULL, '2025-06-04 16:44:56', 'in', 'e0d9e1186ce24fe8a5c7e51642db8466', 'received', '2025-06-04 16:44:57', 1),
(118, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'image', NULL, '/uploads/564048345724355071.jpg', '2025-06-04 16:45:17', 'in', '4309eafd129a4aa4a2c4ddd7ddde5fb8', 'received', '2025-06-04 16:45:19', 1),
(119, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เชค', NULL, '2025-06-04 16:45:57', 'in', '996143e8a79f4c67b44ab8241507b4d8', 'received', '2025-06-04 16:45:58', 1),
(120, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เชค', NULL, '2025-06-04 16:46:05', 'in', '048d9f4c5099453ba0d2167cbb10a38d', 'received', '2025-06-04 16:46:06', 1),
(121, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เช็คๆ', NULL, '2025-06-04 16:50:34', 'in', '576aedb1902e4c1f8125c53b403d97ca', 'received', '2025-06-04 16:50:36', 1),
(122, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เชคๆ', NULL, '2025-06-04 16:50:49', 'in', '080255ca30ba428eba177e052b825d19', 'received', '2025-06-04 16:50:50', 1),
(123, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'file', NULL, '/uploads/564051523563683927.pdf', '2025-06-04 17:16:51', 'in', 'f5798d81a52d49fbb73035ec47415688', 'received', '2025-06-04 17:16:53', 1),
(124, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'file', NULL, '/uploads/564051820285788246.pdf', '2025-06-04 17:19:48', 'in', '057635bda2b34123a799349b5ae05be6', 'received', '2025-06-04 17:19:50', 1),
(125, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ลลบ', NULL, '2025-06-04 18:04:43', 'in', '81c6eabe015e4007bbe51bce655e8392', 'received', '2025-06-04 18:04:45', 1),
(126, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ว่าาส่สา', NULL, '2025-06-04 18:04:55', 'out', NULL, 'received', '2025-06-04 18:04:55', 0),
(127, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'check', NULL, '2025-06-05 09:05:35', 'out', NULL, 'received', '2025-06-05 09:05:35', 0),
(128, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ล', NULL, '2025-06-05 09:11:28', 'in', 'e770f4f831854cb4a5a9fe2e8ba35874', 'received', '2025-06-05 09:11:29', 1),
(129, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ลล', NULL, '2025-06-05 09:44:48', 'in', 'd63dd36e4bdb4d75b9fc17446bfd8b2c', 'received', '2025-06-05 09:44:49', 1),
(130, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ลลล', NULL, '2025-06-05 09:45:37', 'in', 'eb67091182f0495cbd3f217b5389c9b1', 'received', '2025-06-05 09:45:38', 1),
(131, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ส่ง', NULL, '2025-06-05 09:47:42', 'in', 'd872816c31d54ca5a0496395c5a54860', 'received', '2025-06-05 09:47:43', 1),
(132, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เทส', NULL, '2025-06-05 09:50:16', 'in', '20ab004216e048c2825f73215069751b', 'received', '2025-06-05 09:50:17', 1),
(133, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ฟฟ', NULL, '2025-06-05 09:52:27', 'in', 'de5f84184dd54d6cbf8b274ecd36e63f', 'received', '2025-06-05 09:52:29', 1),
(134, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ร', NULL, '2025-06-05 09:52:35', 'in', '64c53d41a43444cc828eddf4bdeac785', 'received', '2025-06-05 09:52:35', 1),
(135, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ล', NULL, '2025-06-05 09:54:01', 'in', 'd1bed71da0a24d2cb506551010cf7f3c', 'received', '2025-06-05 09:54:03', 1),
(136, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'OK KUB', NULL, '2025-06-05 10:01:34', 'out', NULL, 'received', '2025-06-05 10:01:34', 0),
(137, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'เชคๆ', NULL, '2025-06-05 10:13:36', 'in', '02fa63838f9546838ed5f38d6d6cebe8', 'received', '2025-06-05 10:13:38', 1),
(138, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'หฟก', NULL, '2025-06-05 10:13:53', 'out', NULL, 'received', '2025-06-05 10:13:53', 0),
(139, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ฟหก', NULL, '2025-06-05 10:16:09', 'out', NULL, 'received', '2025-06-05 10:16:09', 0),
(140, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'image', NULL, '/uploads/564155166376067549.jpg', '2025-06-05 10:26:27', 'in', '750294e85bed47adaa30430dfe983df0', 'received', '2025-06-05 10:26:29', 1),
(141, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'จจ', NULL, '2025-06-05 10:30:16', 'in', '5d1a033ccb9e41599d51029c1a00a80e', 'received', '2025-06-05 10:30:17', 1),
(142, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'ขข', NULL, '2025-06-05 10:32:50', 'in', 'ffbd519ee9ac4b298c999a6362eabc4f', 'received', '2025-06-05 10:32:51', 1),
(143, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'asdsd\r\nsadasd\r\nasdasd', NULL, '2025-06-05 10:35:42', 'out', NULL, 'received', '2025-06-05 10:35:42', 0),
(144, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'file', NULL, '/uploads/564159395341533715.pdf', '2025-06-05 11:08:29', 'in', 'e38c1e2aee5c4fdaacc3b8d05af3bae6', 'received', '2025-06-05 11:08:34', 1),
(145, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'image', NULL, '/uploads/564159471241920666.jpg', '2025-06-05 11:09:12', 'in', 'db1d6d48e1fd4a6b9fc0831a1d3a4ce9', 'received', '2025-06-05 11:09:15', 1),
(146, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'file', NULL, '/uploads/564159503940714531.pdf', '2025-06-05 11:09:32', 'in', '2f83a8e0241d4d49a428c9fada50e62c', 'received', '2025-06-05 11:09:34', 1),
(147, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'file', NULL, '/uploads/564159592658370868.pdf', '2025-06-05 11:10:25', 'in', '90d2df2c06454e768e6a04d950a7c040', 'received', '2025-06-05 11:10:27', 1),
(148, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'file', NULL, '/uploads/564160128287244668.xlsx', '2025-06-05 11:15:44', 'in', 'fc42c1fe1a6f4e849dbfe1d7c0b63858', 'received', '2025-06-05 11:15:46', 1),
(149, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'file', NULL, '/uploads/564160291328753768.zip', '2025-06-05 11:17:21', 'in', 'b12d8eec80f3427d9435e43f0a143ca1', 'received', '2025-06-05 11:17:24', 1),
(150, 'U4aba230814d0639f9340c050d9dcc09c', 'image', NULL, '/uploads/564165039364243780.jpg', '2025-06-05 12:04:31', 'in', '62b200417df44e559cdd97754cf415c0', 'received', '2025-06-05 12:04:33', 1),
(151, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'สวัสดี', NULL, '2025-06-05 14:47:15', 'in', 'fe7acc526ceb403fb1a2fd28a6f99aa4', 'received', '2025-06-05 14:47:16', 1),
(152, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'Hi ', NULL, '2025-06-05 16:08:00', 'out', NULL, 'received', '2025-06-05 16:08:00', 0),
(153, 'U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'text', 'Hello', NULL, '2025-06-12 11:22:53', 'out', NULL, 'received', '2025-06-12 11:22:53', 0);

-- --------------------------------------------------------

--
-- Table structure for table `line_users`
--

CREATE TABLE `line_users` (
  `user_id` varchar(64) NOT NULL,
  `display_name` varchar(255) DEFAULT NULL,
  `picture_url` text DEFAULT NULL,
  `last_message_at` datetime DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `company_id` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `line_users`
--

INSERT INTO `line_users` (`user_id`, `display_name`, `picture_url`, `last_message_at`, `created_at`, `company_id`) VALUES
('U0bd2c1c6bd7a9f2a2bcaff8a5cdd56ff', 'Fight', 'https://sprofile.line-scdn.net/0hSrGXCm3aDF1qIRysX7hyIhpxDzdJUFVPQhdBaAglVGtXQ0xfFRJHPV8iUDpXGE0CFRVFMw0iUjpmMns7dHfwaW0RUWxWF08LT0JGvA', '2025-06-05 14:47:16', '2025-06-03 10:35:52', NULL),
('U4aba230814d0639f9340c050d9dcc09c', '65200010 กรรณิการ์', 'https://sprofile.line-scdn.net/0huE-XOmGIKmoAITtNSJZUFXBxKQAjUHN4eEMxWz0lcFk1GT9vLhNkWzB0dw9qGG0-KUZnC2VxdFIMMl0MHnfWXgcRd1s8F2k8JUJgiw', '2025-06-05 12:04:33', '2025-06-03 14:13:59', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `monthly_tax_checklists`
--

CREATE TABLE `monthly_tax_checklists` (
  `id` int(11) NOT NULL,
  `header_id` int(11) DEFAULT NULL,
  `item_type` varchar(100) NOT NULL,
  `amount` decimal(12,2) DEFAULT NULL,
  `prepared_by` varchar(255) DEFAULT NULL,
  `prepared_date` date DEFAULT NULL,
  `reviewed_by` varchar(255) DEFAULT NULL,
  `reviewed_date` date DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `monthly_tax_checklists`
--

INSERT INTO `monthly_tax_checklists` (`id`, `header_id`, `item_type`, `amount`, `prepared_by`, `prepared_date`, `reviewed_by`, `reviewed_date`) VALUES
(669, 9, 'ภ.ง.ด.3', '5300.00', '', NULL, '', NULL),
(670, 9, 'ภ.ง.ด.53', '40788.32', '', NULL, '', NULL),
(671, 9, 'SSO', '4500.00', '', NULL, '', NULL),
(692, 9, 'ภ.ง.ด.1', '3600.00', '', NULL, '', NULL),
(725, 11, 'ภงด.1', '3600.00', '', NULL, '', NULL),
(726, 11, 'SSO', '4500.00', '', NULL, '', NULL),
(727, 11, 'ภงด.53', '40788.32', '', NULL, '', NULL),
(728, 11, 'ภงด.3', '5300.00', '', NULL, '', NULL),
(729, 11, 'ภพ.30', '25213.22', '', NULL, '', NULL),
(735, 12, 'ภงด.1', '28848.51', '', NULL, '', NULL),
(737, 12, 'ภงด.53', '4457.73', '', NULL, '', NULL),
(738, 12, 'ภงด.3', '1071.00', '', NULL, '', NULL),
(739, 12, 'ภพ.30', '36697.98', '', NULL, '', NULL),
(745, 13, 'ภงด.1', '799.07', '', NULL, '', NULL),
(746, 13, 'SSO', '40210.00', '', NULL, '', NULL),
(747, 13, 'ภงด.53', '840.00', '', NULL, '', NULL),
(748, 13, 'ภพ.30', '105497.66', '', NULL, '', NULL),
(753, 14, 'ภงด.53', '210.00', '', NULL, '', NULL),
(755, 15, 'SSO', '5100.00', '', NULL, '', NULL),
(756, 15, 'ภงด.53', '326.95', '', NULL, '', NULL),
(757, 15, 'ภงด.3', '105.00', '', NULL, '', NULL),
(761, 16, 'SSO', '1500.00', '', NULL, '', NULL),
(762, 16, 'ภงด.53', '30.00', '', NULL, '', NULL),
(763, 16, 'ภพ.30', '7300.03', '', NULL, '', NULL),
(770, 17, 'ภงด.53', '15648.97', '', NULL, '', NULL),
(771, 17, 'ภงด.3', '4747.42', '', NULL, '', NULL),
(774, 8, 'ภงด.1', '119378.90', '', NULL, '', NULL),
(775, 8, 'ภงด.53', '113707.86', '', NULL, '', NULL),
(783, 18, 'ภงด.1', '155154.88', '', NULL, '', NULL),
(784, 18, 'ภงด.53', '20540.17', '', NULL, '', NULL),
(785, 18, 'ภงด.3', '12999.76', '', NULL, '', NULL),
(789, 19, 'ภงด.1', '118508.01', '', NULL, '', NULL),
(790, 19, 'ภงด.53', '7693.13', '', NULL, '', NULL),
(791, 19, 'ภงด.3', '948.00', '', NULL, '', NULL),
(795, 20, 'ภงด.1', '3791.66', '', NULL, '', NULL),
(796, 20, 'SSO', '2400.00', '', NULL, '', NULL),
(797, 20, 'ภงด.53', '210.00', '', NULL, '', NULL),
(798, 20, 'ภงด.3', '2010.31', '', NULL, '', NULL),
(803, 21, 'SSO', '4240.00', '', NULL, '', NULL),
(804, 21, 'ภงด.53', '2600.12', '', NULL, '', NULL),
(805, 21, 'ภงด.3', '75.00', '', NULL, '', NULL),
(806, 21, 'ภพ.30', '5198.63', '', NULL, '', NULL),
(811, 22, 'ภงด.1', '8791.66', '', NULL, '', NULL),
(812, 22, 'SSO', '11850.00', '', NULL, '', NULL),
(813, 22, 'ภงด.53', '19128.99', '', NULL, '', NULL),
(814, 22, 'ภพ.30', '573.15', '', NULL, '', NULL),
(819, 23, 'ภงด.53', '30.00', '', NULL, '', NULL),
(820, 23, 'ภพ.30', '2377.72', '', NULL, '', NULL),
(823, 24, 'ภงด.1', '11837.00', '', NULL, '', NULL),
(824, 24, 'SSO', '9000.00', '', NULL, '', NULL),
(825, 24, 'ภงด.53', '533.86', '', NULL, '', NULL),
(826, 24, 'ภงด.3', '120.00', '', NULL, '', NULL),
(831, 25, 'ภงด.1', '25057.65', '', NULL, '', NULL),
(832, 25, 'SSO', '6000.00', '', NULL, '', NULL),
(833, 25, 'ภงด.53', '315.00', '', NULL, '', NULL),
(834, 25, 'ภงด.3', '3000.00', '', NULL, '', NULL),
(835, 25, 'ภพ.30', '21484.20', '', NULL, '', NULL),
(841, 26, 'SSO', '3000.00', '', NULL, '', NULL),
(843, 27, 'ภงด.1', '3679.17', '', NULL, '', NULL),
(845, 10, 'ภงด.1', '3229.18', '', NULL, '', NULL),
(847, 28, 'SSO', '4800.00', '', NULL, '', NULL),
(848, 28, 'ภงด.53', '90.00', '', NULL, '', NULL),
(851, 29, 'ภงด.1', '2508.83', '', NULL, '', NULL),
(852, 29, 'ภงด.53', '285.00', '', NULL, '', NULL),
(855, 30, 'ภงด.53', '0.00', '255', NULL, '', NULL),
(857, 31, 'ภงด.53', '75.00', '', NULL, '', NULL),
(860, 32, 'ภงด.1', '24524.09', '', NULL, '', NULL),
(864, 33, 'ภพ.36', '50.59', '', NULL, '', NULL),
(865, 33, 'ภงด.54', '36.13', '', NULL, '', NULL),
(868, 34, 'ภงด.3', '14736.84', '', NULL, '', NULL),
(869, 34, 'ภงด.53', '60.00', '', NULL, '', NULL),
(872, 35, 'ภงด.53', '1545.00', '', NULL, '', NULL),
(874, 36, 'ภงด.53', '300.00', '', NULL, '', NULL),
(876, 10, 'SSO', '7500.00', '', NULL, '', NULL),
(895, 7, 'ภงด.1', '12000.00', 'นิด', '2025-06-17', 'หน่อย', '2025-06-17'),
(897, 7, 'รายงานภาษีขาย', '0.00', '', NULL, '', NULL),
(898, 7, 'รายงานภาษีซื้อ', '0.00', '', NULL, '', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `monthly_tax_headers`
--

CREATE TABLE `monthly_tax_headers` (
  `id` int(11) NOT NULL,
  `company_id` int(11) NOT NULL,
  `year` int(11) NOT NULL,
  `month` int(11) NOT NULL,
  `invoice_by` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `monthly_tax_headers`
--

INSERT INTO `monthly_tax_headers` (`id`, `company_id`, `year`, `month`, `invoice_by`) VALUES
(1, 8, 2025, 6, ''),
(3, 4, 2025, 6, '11'),
(4, 3, 2025, 6, 'แก้ไข'),
(5, 1, 2025, 6, '11'),
(6, 8, 2025, 7, '13'),
(7, 22, 2025, 6, ''),
(8, 21, 2025, 6, ''),
(9, 11, 2025, 6, ''),
(10, 49, 2025, 6, ''),
(11, 12, 2025, 6, ''),
(12, 13, 2025, 6, ''),
(13, 15, 2025, 6, ''),
(14, 16, 2025, 6, ''),
(15, 18, 2025, 6, ''),
(16, 19, 2025, 6, ''),
(17, 20, 2025, 6, ''),
(18, 23, 2025, 6, ''),
(19, 24, 2025, 6, ''),
(20, 35, 2025, 6, ''),
(21, 36, 2025, 6, ''),
(22, 39, 2025, 6, ''),
(23, 41, 2025, 6, ''),
(24, 42, 2025, 6, ''),
(25, 44, 2025, 6, ''),
(26, 47, 2025, 6, ''),
(27, 48, 2025, 6, ''),
(28, 50, 2025, 6, ''),
(29, 52, 2025, 6, ''),
(30, 53, 2025, 6, ''),
(31, 54, 2025, 6, ''),
(32, 55, 2025, 6, ''),
(33, 56, 2025, 6, ''),
(34, 57, 2025, 6, ''),
(35, 61, 2025, 6, ''),
(36, 85, 2025, 6, ''),
(37, 22, 2025, 5, '');

-- --------------------------------------------------------

--
-- Table structure for table `ocrtaxcert`
--

CREATE TABLE `ocrtaxcert` (
  `id` int(11) NOT NULL,
  `filename` varchar(255) DEFAULT NULL,
  `document_type` varchar(100) DEFAULT NULL,
  `document_form` varchar(100) DEFAULT NULL,
  `book_number` varchar(100) DEFAULT NULL,
  `document_number` varchar(100) DEFAULT NULL,
  `tax_deductor_name` varchar(255) DEFAULT NULL,
  `tax_deductor_tax_id` varchar(20) DEFAULT NULL,
  `tax_deductor_address` text DEFAULT NULL,
  `taxpayer_name` varchar(255) DEFAULT NULL,
  `taxpayer_tax_id` varchar(20) DEFAULT NULL,
  `taxpayer_address` text DEFAULT NULL,
  `payment_types` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`payment_types`)),
  `total_amount` decimal(12,2) DEFAULT NULL,
  `total_tax` decimal(12,2) DEFAULT NULL,
  `social_security_amount` decimal(12,2) DEFAULT NULL,
  `social_security_year` int(11) DEFAULT NULL,
  `tax_payer_method` varchar(100) DEFAULT NULL,
  `jsonraw` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`jsonraw`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `ocrtaxcert`
--

INSERT INTO `ocrtaxcert` (`id`, `filename`, `document_type`, `document_form`, `book_number`, `document_number`, `tax_deductor_name`, `tax_deductor_tax_id`, `tax_deductor_address`, `taxpayer_name`, `taxpayer_tax_id`, `taxpayer_address`, `payment_types`, `total_amount`, `total_tax`, `social_security_amount`, `social_security_year`, `tax_payer_method`, `jsonraw`, `created_at`) VALUES
(19, '20250602_121029.jpg', 'ใบกำกับภาษี/ใบเสร็จรับเงิน', '', '', 'TAX2025010002', 'บริษัท บี.โอ.เอส.เอส. ออดิท แอนด์ แอดไวเซอรี่ จำกัด', '0105556080827', '129/28 อาคารรัชดาออร์คิด ทาวเวอร์ ชั้นที่ 5 ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310', 'บริษัท เนื้อทอง ดีเวลลอปเม้นท์ จำกัด', '0105559139032', '411/117 ถนนจรัญสนิทวงศ์ แขวงบางขุนศรี เขตบางกอกน้อย กรุงเทพมหานคร 10700 10700', '[{\"paymentDate\":\"27/01/2025\",\"amount\":3000,\"withholdingTax\":210}]', '3210.00', '210.00', '0.00', 0, '', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบกำกับภาษี/ใบเสร็จรับเงิน\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX2025010002\",\"taxDeductor\":{\"name\":\"บริษัท บี.โอ.เอส.เอส. ออดิท แอนด์ แอดไวเซอรี่ จำกัด\",\"taxId\":\"0105556080827\",\"address\":\"129/28 อาคารรัชดาออร์คิด ทาวเวอร์ ชั้นที่ 5 ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"taxpayer\":{\"name\":\"บริษัท เนื้อทอง ดีเวลลอปเม้นท์ จำกัด\",\"taxId\":\"0105559139032\",\"address\":\"411/117 ถนนจรัญสนิทวงศ์ แขวงบางขุนศรี เขตบางกอกน้อย กรุงเทพมหานคร 10700 10700\"},\"paymentTypes\":[{\"paymentDate\":\"27/01/2025\",\"amount\":3000,\"withholdingTax\":210}],\"totalAmount\":3210,\"totalTax\":210,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":842},\"process_ms\":7342}', '2025-06-02 05:11:00'),
(20, '20250602_132221.jpg', 'ใบเสร็จรับเงิน', '', '', 'RE-TTL202501002', 'บริษัท ไทย แทคซ์ แอนด์ ลอว์ จำกัด', '0-1055-52137-52-2', '677/4 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310', 'ห้างหุ้นส่วนจำกัด บัวทองวัฒนาอุตสาหกรรม', '0-1035-17017-82-4', '372 ซอยนาทอง ถนนรัชดาภิเษก แขวงดินแดง เขตดินแดง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"31/01/2568\",\"amount\":50000,\"withholdingTax\":1500}]', '50000.00', '1500.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"RE-TTL202501002\",\"taxDeductor\":{\"name\":\"บริษัท ไทย แทคซ์ แอนด์ ลอว์ จำกัด\",\"taxId\":\"0-1055-52137-52-2\",\"address\":\"677/4 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"taxpayer\":{\"name\":\"ห้างหุ้นส่วนจำกัด บัวทองวัฒนาอุตสาหกรรม\",\"taxId\":\"0-1035-17017-82-4\",\"address\":\"372 ซอยนาทอง ถนนรัชดาภิเษก แขวงดินแดง เขตดินแดง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"31/01/2568\",\"amount\":50000,\"withholdingTax\":1500}],\"totalAmount\":50000,\"totalTax\":1500,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1280},\"process_ms\":8716}', '2025-06-02 06:23:14'),
(21, '20250602_132141.jpg', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2501002', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'BT03 บริษัท ปทุมเฟล็กซ์ แพ็คเกจจิ้ง จํากัด', '0105549141760', 'เลขที่ 99 หมู่ 7 ตำบลคลองสาม อำเภอคลองหลวง จังหวัดปทุมธานี 12120', '[{\"paymentDate\":\"10/01/2025\",\"amount\":33644.86,\"withholdingTax\":0}]', '36000.00', '2355.14', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2501002\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"BT03 บริษัท ปทุมเฟล็กซ์ แพ็คเกจจิ้ง จํากัด\",\"taxId\":\"0105549141760\",\"address\":\"เลขที่ 99 หมู่ 7 ตำบลคลองสาม อำเภอคลองหลวง จังหวัดปทุมธานี 12120\"},\"paymentTypes\":[{\"paymentDate\":\"10/01/2025\",\"amount\":33644.86,\"withholdingTax\":0}],\"totalAmount\":36000,\"totalTax\":2355.14,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1130},\"process_ms\":8148}', '2025-06-02 06:23:29'),
(22, 'TaxInvoice.png', 'ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี', '', '', 'TAX-2504007', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT21 บริษัท ศูนย์แดด-แคมทันตกรรมทรี เอส จำกัด', '0105558054980', 'เลขที่ 496 ซอย รัชดานิเวศน์แยก 14 แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"15/04/2025\",\"amount\":14000,\"withholdingTax\":null},{\"paymentDate\":\"15/04/2025\",\"amount\":2000,\"withholdingTax\":null},{\"paymentDate\":\"15/04/2025\",\"amount\":1000,\"withholdingTax\":null}]', '18190.00', '1190.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2504007\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT21 บริษัท ศูนย์แดด-แคมทันตกรรมทรี เอส จำกัด\",\"taxId\":\"0105558054980\",\"address\":\"เลขที่ 496 ซอย รัชดานิเวศน์แยก 14 แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"15/04/2025\",\"amount\":14000,\"withholdingTax\":null},{\"paymentDate\":\"15/04/2025\",\"amount\":2000,\"withholdingTax\":null},{\"paymentDate\":\"15/04/2025\",\"amount\":1000,\"withholdingTax\":null}],\"totalAmount\":18190,\"totalTax\":1190,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1158},\"process_ms\":6143}', '2025-06-02 06:49:50'),
(23, 'RE-TTL202506002_à¸ªà¸¡à¸²à¸à¸¡à¹à¸à¸¢ - à¸à¸µà¸ à¸à¸±à¸à¸à¸²à¸à¸²à¸£à¹à¸à¸à¸¢à¹à¹à¸à¸à¸à¸µà¸.pdf', 'ใบเสร็จรับเงิน', '', '', 'RE-TTL202506002', 'Thai Tax & Law Co.,Ltd.', '0-1055-52137-52-2', '677/4 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310', 'สมาคมไทย - จีน พัฒนาการแพทย์แผนจีน', '0-9930-00436-37-7', '135 ซอยพหลโยธิน 7 แขวงพญาไท เขตพญาไท กรุงเทพฯ 10400', '[{\"paymentDate\":\"28/05/2568\",\"amount\":5820,\"withholdingTax\":180}]', '6000.00', '180.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"RE-TTL202506002\",\"taxDeductor\":{\"name\":\"Thai Tax & Law Co.,Ltd.\",\"taxId\":\"0-1055-52137-52-2\",\"address\":\"677/4 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"taxpayer\":{\"name\":\"สมาคมไทย - จีน พัฒนาการแพทย์แผนจีน\",\"taxId\":\"0-9930-00436-37-7\",\"address\":\"135 ซอยพหลโยธิน 7 แขวงพญาไท เขตพญาไท กรุงเทพฯ 10400\"},\"paymentTypes\":[{\"paymentDate\":\"28/05/2568\",\"amount\":5820,\"withholdingTax\":180}],\"totalAmount\":6000,\"totalTax\":180,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1435},\"process_ms\":6511}', '2025-06-11 06:19:54'),
(24, 'RE-TTL202506003_à¹à¸à¸´à¸à¸à¸²à¸¢.pdf', 'ใบเสร็จรับเงิน', '', '', 'RE-TTL202506003', 'Thai Tax & Law Co.,Ltd.', '0-1055-52137-52-2', '677/4 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310', 'บริษัท บ้านเนินปาย จำกัด', '0-1055-49113-71-5', '559 ซอยศูนย์วิจัย 4 ถนนพระราม 9 แขวงบางกะปิ เขตห้วยขวาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"30/05/2568\",\"amount\":7760,\"withholdingTax\":240}]', '8000.00', '240.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"RE-TTL202506003\",\"taxDeductor\":{\"name\":\"Thai Tax & Law Co.,Ltd.\",\"taxId\":\"0-1055-52137-52-2\",\"address\":\"677/4 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"taxpayer\":{\"name\":\"บริษัท บ้านเนินปาย จำกัด\",\"taxId\":\"0-1055-49113-71-5\",\"address\":\"559 ซอยศูนย์วิจัย 4 ถนนพระราม 9 แขวงบางกะปิ เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"30/05/2568\",\"amount\":7760,\"withholdingTax\":240}],\"totalAmount\":8000,\"totalTax\":240,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1477},\"process_ms\":6567}', '2025-06-11 06:43:35'),
(25, 'RE-TTL202506004_à¸à¸à¸ à¸2515.pdf', 'ใบเสร็จรับเงิน', '', '', 'RE-TTL202506004', 'Thai Tax & Law Co.,Ltd.', '0-1055-52137-52-2', '677/4 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310', 'บริษัท ธนภณ2515 โปรดัคท์ จำกัด', '0-1055-66051-31-5', '4/1076 ซอยเสรีไทย 57 แขวงคลองกุ่ม เขตบึงกุ่ม กรุงเทพมหานคร', '[{\"paymentDate\":\"26/05/2568\",\"amount\":11640,\"withholdingTax\":null}]', '12000.00', '360.00', '0.00', 0, '', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"RE-TTL202506004\",\"taxDeductor\":{\"name\":\"Thai Tax & Law Co.,Ltd.\",\"taxId\":\"0-1055-52137-52-2\",\"address\":\"677/4 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"taxpayer\":{\"name\":\"บริษัท ธนภณ2515 โปรดัคท์ จำกัด\",\"taxId\":\"0-1055-66051-31-5\",\"address\":\"4/1076 ซอยเสรีไทย 57 แขวงคลองกุ่ม เขตบึงกุ่ม กรุงเทพมหานคร\"},\"paymentTypes\":[{\"paymentDate\":\"26/05/2568\",\"amount\":11640,\"withholdingTax\":null}],\"totalAmount\":12000,\"totalTax\":360,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1483},\"process_ms\":6344}', '2025-06-11 06:49:37'),
(26, 'RE-TTL202506005_à¸à¸±à¸à¸à¸²à¸¢à¸à¹à¹à¸à¹à¸à¸­à¸£à¹à¸à¸´à¹à¸§.pdf', 'ใบเสร็จรับเงิน', '', '', 'RE-TTL202506005', 'Thai Tax & Law Co.,Ltd.', '0-1055-52137-52-2', '677/4 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310', 'ห้างหุ้นส่วนจำกัด ซันชายน์เปเปอร์ทิ้ว', '0-1135-32002-53-1', 'เลขที่ 30/1 หมู่ 1 ถนน บางนา-ตราด ตำบล/แขวง บางพลีน้อย อำเภอ/เขต บางบ่อ จังหวัด สมุทรปราการ 10560', '[{\"paymentDate\":\"10/06/2568\",\"amount\":20000,\"withholdingTax\":600}]', '20000.00', '600.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"RE-TTL202506005\",\"taxDeductor\":{\"name\":\"Thai Tax & Law Co.,Ltd.\",\"taxId\":\"0-1055-52137-52-2\",\"address\":\"677/4 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"taxpayer\":{\"name\":\"ห้างหุ้นส่วนจำกัด ซันชายน์เปเปอร์ทิ้ว\",\"taxId\":\"0-1135-32002-53-1\",\"address\":\"เลขที่ 30/1 หมู่ 1 ถนน บางนา-ตราด ตำบล/แขวง บางพลีน้อย อำเภอ/เขต บางบ่อ จังหวัด สมุทรปราการ 10560\"},\"paymentTypes\":[{\"paymentDate\":\"10/06/2568\",\"amount\":20000,\"withholdingTax\":600}],\"totalAmount\":20000,\"totalTax\":600,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1484},\"process_ms\":6960}', '2025-06-11 06:49:56'),
(27, 'RE-202506001_à¸ªà¸¡à¸²à¸à¸¡à¸à¸²à¸£à¸à¹à¸²à¸ à¸²à¸à¸à¸°à¸§à¸±à¸à¸à¸à¹à¸à¸µà¸¢à¸à¹à¸«à¸à¸·à¸­à¸à¸µà¸à¹à¸à¸¢.pdf', 'ใบเสร็จ', '', '', 'RE-202506001', 'บริษัท การบัญชี อิเล็กทรอนิกส์ จำกัด', '0-1055-34091-23-1', '109 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310', 'สมาคมไทย - จีน พัฒนาการแพทย์แผนจีน', '0-9930-00436-37-7', '135 ซอยพหลโยธิน 7 แขวงพญาไท เขตพญาไท กรุงเทพ 10400', '[{\"paymentDate\":\"28/05/2568\",\"amount\":3880,\"withholdingTax\":120}]', '4000.00', '120.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จ\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"RE-202506001\",\"taxDeductor\":{\"name\":\"บริษัท การบัญชี อิเล็กทรอนิกส์ จำกัด\",\"taxId\":\"0-1055-34091-23-1\",\"address\":\"109 ซอยพิบูลอุปถัมภ์ แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"taxpayer\":{\"name\":\"สมาคมไทย - จีน พัฒนาการแพทย์แผนจีน\",\"taxId\":\"0-9930-00436-37-7\",\"address\":\"135 ซอยพหลโยธิน 7 แขวงพญาไท เขตพญาไท กรุงเทพ 10400\"},\"paymentTypes\":[{\"paymentDate\":\"28/05/2568\",\"amount\":3880,\"withholdingTax\":120}],\"totalAmount\":4000,\"totalTax\":120,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1399},\"process_ms\":6419}', '2025-06-11 07:29:51'),
(28, 'TAX-2505013.pdf', 'ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี', '', '', 'TAX-2505013', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'CH3 บริษัท ฉางอัน เมดิคอล จำกัด', '0105563053147', 'เลขที่ 129/28 อาคารรัชดาออร์คิด ทาวเวอร์ ชั้นที่ 5 ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":null,\"amount\":2500,\"withholdingTax\":175},{\"paymentDate\":null,\"amount\":1000,\"withholdingTax\":70},{\"paymentDate\":null,\"amount\":1500,\"withholdingTax\":105}]', '5350.00', '350.00', '0.00', 0, '', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505013\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"CH3 บริษัท ฉางอัน เมดิคอล จำกัด\",\"taxId\":\"0105563053147\",\"address\":\"เลขที่ 129/28 อาคารรัชดาออร์คิด ทาวเวอร์ ชั้นที่ 5 ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":null,\"amount\":2500,\"withholdingTax\":175},{\"paymentDate\":null,\"amount\":1000,\"withholdingTax\":70},{\"paymentDate\":null,\"amount\":1500,\"withholdingTax\":105}],\"totalAmount\":5350,\"totalTax\":350,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1390},\"process_ms\":7117}', '2025-06-11 07:59:18'),
(29, 'TAX-2505012_à¹à¸à¹à¸²à¹à¸à¸£à¸´à¸à¸ªà¸¸à¸.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505012', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'CH5 บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด', '0115567009509', 'เลขที่ 129/28 อาคารรัชดาออคิดทาวเวอร์ ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"14/05/2025\",\"amount\":1000,\"withholdingTax\":70},{\"paymentDate\":\"16/05/2025\",\"amount\":1000,\"withholdingTax\":70}]', '2140.00', '140.00', '0.00', 0, '', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505012\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"CH5 บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด\",\"taxId\":\"0115567009509\",\"address\":\"เลขที่ 129/28 อาคารรัชดาออคิดทาวเวอร์ ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"14/05/2025\",\"amount\":1000,\"withholdingTax\":70},{\"paymentDate\":\"16/05/2025\",\"amount\":1000,\"withholdingTax\":70}],\"totalAmount\":2140,\"totalTax\":140,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1350},\"process_ms\":7043}', '2025-06-11 08:37:06'),
(30, 'TAX-2505011_à¸à¸±à¸à¸«à¸¡à¸´à¸.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505011', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'AN3 บริษัท ถัง หมิง กรีน เฮลท์ จำกัด', '0105552134728', 'เลขที่ 522/179 ซอย รามคำแหง 39 (เทพลีลา 1) แขวงวังทองหลาง เขต วังทองหลาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"27/05/2025\",\"amount\":9000,\"withholdingTax\":630}]', '9630.00', '630.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', NULL, '2025-06-11 08:37:33'),
(31, 'TAX-2505011_à¸à¸±à¸à¸«à¸¡à¸´à¸.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505011', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'AN3 บริษัท ถัง หมิง กรีน เฮลท์ จำกัด', '0105552134728', 'เลขที่ 522/179 ซอย รามคำแหง 39 (เทพลีลา 1) แขวงวังทองหลาง เขต วังทองหลาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"27/05/2025\",\"amount\":9000,\"withholdingTax\":630}]', '9630.00', '630.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', NULL, '2025-06-11 08:51:06'),
(32, 'TAX-2505010_à¹à¸à¹à¸²à¹à¸à¸£à¸´à¸à¸ªà¸¸à¸.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505010', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'CH5 บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด', '0115567009509', 'เลขที่ 129/28 อาคารรัชดาออคิดทาวเวอร์ ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"31/05/2025\",\"amount\":2000,\"withholdingTax\":140}]', '2140.00', '140.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '[{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505010\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"CH5 บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด\",\"taxId\":\"0115567009509\",\"address\":\"เลขที่ 129/28 อาคารรัชดาออคิดทาวเวอร์ ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"31/05/2025\",\"amount\":2000,\"withholdingTax\":140}],\"totalAmount\":2140,\"totalTax\":140,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1232},\"process_ms\":6651},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505010\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"CH5 บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด\",\"taxId\":\"0115567009509\",\"address\":\"เลขที่ 129/28 อาคารรัชดาออคิดทาวเวอร์ ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"31/05/2025\",\"amount\":2000,\"withholdingTax\":140}],\"totalAmount\":2140,\"totalTax\":140,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1227},\"process_ms\":6476},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505010\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"CH5 บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด\",\"taxId\":\"0115567009509\",\"address\":\"เลขที่ 129/28 อาคารรัชดาออคิดทาวเวอร์ ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"31/05/2025\",\"amount\":2000,\"withholdingTax\":140}],\"totalAmount\":2140,\"totalTax\":140,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1227},\"process_ms\":6476}]', '2025-06-11 09:12:44'),
(33, 'TAX-2505009_à¸à¸²à¸à¸­à¸±à¸ à¹à¸¡à¸à¸´à¸à¸­à¸¥.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505009', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'CH3 บริษัท ฉางอัน เมดิคอล จำกัด', '0105563053147', 'เลขที่ 129/28 อาคารรัชดาออร์คิด ทาวเวอร์ ชั้นที่ 5 ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"31/05/2025\",\"amount\":1000,\"withholdingTax\":70}]', '1070.00', '70.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '[{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505009\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"CH3 บริษัท ฉางอัน เมดิคอล จำกัด\",\"taxId\":\"0105563053147\",\"address\":\"เลขที่ 129/28 อาคารรัชดาออร์คิด ทาวเวอร์ ชั้นที่ 5 ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"31/05/2025\",\"amount\":1000,\"withholdingTax\":70}],\"totalAmount\":1070,\"totalTax\":70,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1222},\"process_ms\":6605},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505009\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"CH3 บริษัท ฉางอัน เมดิคอล จำกัด\",\"taxId\":\"0105563053147\",\"address\":\"เลขที่ 129/28 อาคารรัชดาออร์คิด ทาวเวอร์ ชั้นที่ 5 ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"31/05/2025\",\"amount\":1000,\"withholdingTax\":70}],\"totalAmount\":1070,\"totalTax\":70,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1220},\"process_ms\":6575},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505009\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"CH3 บริษัท ฉางอัน เมดิคอล จำกัด\",\"taxId\":\"0105563053147\",\"address\":\"เลขที่ 129/28 อาคารรัชดาออร์คิด ทาวเวอร์ ชั้นที่ 5 ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"16/05/2025\",\"amount\":1000,\"withholdingTax\":70}],\"totalAmount\":1070,\"totalTax\":70,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1220},\"process_ms\":6456}]', '2025-06-11 09:21:32'),
(34, 'TAX-2505008_à¸­à¸µà¸à¸µ à¸ªà¹à¸à¸.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505008', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT12 บริษัท อีซี สเปซ จำกัด', '0105531035429', 'เลขที่ 1265 หมู่ 1 ถนน เทพารักษ์ ตำบล เทพารักษ์ อำเภอเมืองสมุทรปราการ จังหวัดสมุทรปราการ 10270', '[{\"paymentDate\":\"12/05/2025\",\"amount\":7000,\"withholdingTax\":560},{\"paymentDate\":\"12/05/2025\",\"amount\":1000,\"withholdingTax\":80}]', '8560.00', '560.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505008\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT12 บริษัท อีซี สเปซ จำกัด\",\"taxId\":\"0105531035429\",\"address\":\"เลขที่ 1265 หมู่ 1 ถนน เทพารักษ์ ตำบล เทพารักษ์ อำเภอเมืองสมุทรปราการ จังหวัดสมุทรปราการ 10270\"},\"paymentTypes\":[{\"paymentDate\":\"12/05/2025\",\"amount\":7000,\"withholdingTax\":560},{\"paymentDate\":\"12/05/2025\",\"amount\":1000,\"withholdingTax\":80}],\"totalAmount\":8560,\"totalTax\":560,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1254},\"process_ms\":6664}', '2025-06-11 09:21:56'),
(35, 'TAX-2505006_à¹à¸à¸£à¹à¸à¸ à¹à¸¥à¸à¹à¸à¸´à¹à¸.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505006', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT4 บริษัท โปรเจค ไลท์ติ้ง ดีไซน์ จำกัด', '0105556020191', 'เลขที่ 101 ชั้น 7 อาคาร โมบิคอม 3 ซอย พระพินิจ ถนน นราธิวาสราชนครินทร์ แขวงทุ่งมหาเมฆ เขตสาทร กรุงเทพมหานคร 10120', '[{\"paymentDate\":\"30/05/2025\",\"amount\":10000,\"withholdingTax\":700}]', '10700.00', '700.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505006\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT4 บริษัท โปรเจค ไลท์ติ้ง ดีไซน์ จำกัด\",\"taxId\":\"0105556020191\",\"address\":\"เลขที่ 101 ชั้น 7 อาคาร โมบิคอม 3 ซอย พระพินิจ ถนน นราธิวาสราชนครินทร์ แขวงทุ่งมหาเมฆ เขตสาทร กรุงเทพมหานคร 10120\"},\"paymentTypes\":[{\"paymentDate\":\"30/05/2025\",\"amount\":10000,\"withholdingTax\":700}],\"totalAmount\":10700,\"totalTax\":700,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1218},\"process_ms\":6514}', '2025-06-11 09:42:26'),
(36, 'TAX-2505005_à¸£à¸¸à¹à¸à¸­à¸£à¸¸à¸.pdf', 'ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี', '', '', 'TAX-2505005', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT9 บริษัท รุ่งอรุณ แมนชั่น จำกัด', '0105548152521', 'เลขที่ 3/9 ซอย สุขุมวิท 36 แขวง คลองตัน เขตคลองเตย กรุงเทพมหานคร 10110', '[{\"paymentDate\":\"13/05/2025\",\"amount\":6500,\"withholdingTax\":455}]', '6955.00', '455.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505005\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT9 บริษัท รุ่งอรุณ แมนชั่น จำกัด\",\"taxId\":\"0105548152521\",\"address\":\"เลขที่ 3/9 ซอย สุขุมวิท 36 แขวง คลองตัน เขตคลองเตย กรุงเทพมหานคร 10110\"},\"paymentTypes\":[{\"paymentDate\":\"13/05/2025\",\"amount\":6500,\"withholdingTax\":455}],\"totalAmount\":6955,\"totalTax\":455,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1161},\"process_ms\":6385}', '2025-06-11 09:49:23'),
(37, 'OA-RE2505003_à¸à¸²à¸à¸à¸­à¸à¹à¸¥à¸«à¸°à¸à¸´à¸.pdf', 'ใบเสร็จรับเงิน/ใบกำกับภาษี', '', '', 'OA-RE2505003', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT29 บริษัท บางกอกโลหะกิจเครื่องเหล็กเครื่องมือ จํากัด', '0105524009744', 'เลขที่ 325/2 ซอย พระรามที่ 2 ซอย 25 ถนน พระรามที่ 2 แขวงบางมด เขต จอมทอง กรุงเทพมหานคร 10150', '[{\"paymentDate\":\"10/06/2025\",\"amount\":29960,\"withholdingTax\":840}]', '29960.00', '1960.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน/ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"OA-RE2505003\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT29 บริษัท บางกอกโลหะกิจเครื่องเหล็กเครื่องมือ จํากัด\",\"taxId\":\"0105524009744\",\"address\":\"เลขที่ 325/2 ซอย พระรามที่ 2 ซอย 25 ถนน พระรามที่ 2 แขวงบางมด เขต จอมทอง กรุงเทพมหานคร 10150\"},\"paymentTypes\":[{\"paymentDate\":\"10/06/2025\",\"amount\":29960,\"withholdingTax\":840}],\"totalAmount\":29960,\"totalTax\":1960,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1333},\"process_ms\":6255}', '2025-06-11 09:49:42'),
(38, 'OA-RE2505005_à¹à¸¢à¸ªà¸­à¸´à¸à¸ªà¸¡à¸²à¸£à¹à¸.pdf', 'ใบเสร็จรับเงิน/ใบกำกับภาษี', '', '', 'OA-RE2505005', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT6 บริษัท เยส อิท สมาร์ท จำกัด', '0105554150372', 'เลขที่ 114/28 หมู่ 9 ตำบลห้วยใหญ่ อำเภอบางละมุง จังหวัดชลบุรี 20150', '[{\"paymentDate\":null,\"amount\":3000,\"withholdingTax\":null},{\"paymentDate\":null,\"amount\":2500,\"withholdingTax\":null},{\"paymentDate\":null,\"amount\":1500,\"withholdingTax\":null}]', '7490.00', '490.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน/ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"OA-RE2505005\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT6 บริษัท เยส อิท สมาร์ท จำกัด\",\"taxId\":\"0105554150372\",\"address\":\"เลขที่ 114/28 หมู่ 9 ตำบลห้วยใหญ่ อำเภอบางละมุง จังหวัดชลบุรี 20150\"},\"paymentTypes\":[{\"paymentDate\":null,\"amount\":3000,\"withholdingTax\":null},{\"paymentDate\":null,\"amount\":2500,\"withholdingTax\":null},{\"paymentDate\":null,\"amount\":1500,\"withholdingTax\":null}],\"totalAmount\":7490,\"totalTax\":490,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1432},\"process_ms\":6862}', '2025-06-11 09:49:57'),
(39, 'OA-RE2505006_à¹à¸à¸£à¸§888.pdf', 'ใบเสร็จรับเงิน/ใบกำกับภาษี', '', '', 'OA-RE2505006', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT17 บริษัท แพรว 888 จำกัด', '0105553079712', 'เลขที่ 100/2 หมู่ 2 ซอย แจ้งวัฒนะ 10 ถนน แจ้งวัฒนะ แขวงทุ่งสองห้อง เขต หลักสี่ กรุงเทพมหานคร 10210', '[{\"paymentDate\":\"10/05/2025\",\"amount\":7000,\"withholdingTax\":210}]', '7490.00', '490.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน/ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"OA-RE2505006\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT17 บริษัท แพรว 888 จำกัด\",\"taxId\":\"0105553079712\",\"address\":\"เลขที่ 100/2 หมู่ 2 ซอย แจ้งวัฒนะ 10 ถนน แจ้งวัฒนะ แขวงทุ่งสองห้อง เขต หลักสี่ กรุงเทพมหานคร 10210\"},\"paymentTypes\":[{\"paymentDate\":\"10/05/2025\",\"amount\":7000,\"withholdingTax\":210}],\"totalAmount\":7490,\"totalTax\":490,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1324},\"process_ms\":7085}', '2025-06-11 09:50:11'),
(40, 'TAX-2505002_à¸à¸´à¸§à¸ªà¹à¸à¸à¹.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505002', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'AN1 บริษัท นิวสเปซ์ อินเตอร์เนชั่นแนล เทรดดิ้ง จำกัด', '0105541015307', 'เลขที่ 522/179 ซอย รามคำแหง 39(เทพลีลา1) แขวงวังทองหลาง เขต วังทองหลาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"19/05/2025\",\"amount\":4000,\"withholdingTax\":280}]', '4280.00', '280.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505002\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"AN1 บริษัท นิวสเปซ์ อินเตอร์เนชั่นแนล เทรดดิ้ง จำกัด\",\"taxId\":\"0105541015307\",\"address\":\"เลขที่ 522/179 ซอย รามคำแหง 39(เทพลีลา1) แขวงวังทองหลาง เขต วังทองหลาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"19/05/2025\",\"amount\":4000,\"withholdingTax\":280}],\"totalAmount\":4280,\"totalTax\":280,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1216},\"process_ms\":6553}', '2025-06-11 09:50:27'),
(41, 'TAX-2505003_à¸¨à¸¹à¸à¸¢à¹à¹à¸à¸-à¹à¸à¸¡à¸à¸±à¸à¸à¸à¸£à¸£à¸¡à¸à¸£à¸µà¹à¸­à¸ª.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505003', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT21 บริษัท ศูนย์แคด-แคมทันตกรรมทรี เอส จำกัด', '0105558054980', 'เลขที่ 496 ซอย รัชดานิเวศน์แยก 14 แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"08/05/2025\",\"amount\":14000,\"withholdingTax\":null},{\"paymentDate\":\"08/05/2025\",\"amount\":2000,\"withholdingTax\":null},{\"paymentDate\":\"08/05/2025\",\"amount\":1000,\"withholdingTax\":null}]', '18190.00', '1190.00', '0.00', 0, '', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505003\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT21 บริษัท ศูนย์แคด-แคมทันตกรรมทรี เอส จำกัด\",\"taxId\":\"0105558054980\",\"address\":\"เลขที่ 496 ซอย รัชดานิเวศน์แยก 14 แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"08/05/2025\",\"amount\":14000,\"withholdingTax\":null},{\"paymentDate\":\"08/05/2025\",\"amount\":2000,\"withholdingTax\":null},{\"paymentDate\":\"08/05/2025\",\"amount\":1000,\"withholdingTax\":null}],\"totalAmount\":18190,\"totalTax\":1190,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1385},\"process_ms\":7323}', '2025-06-11 09:50:51'),
(42, 'TAX-2505004_à¸à¸´à¸à¸à¸µà¹.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505004', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT35 บริษัท พิบบี้ จำกัด', '0105556059178', 'เลขที่ 1588/4 ถนน เทพรัตน แขวง บางนาใต้ เขตบางนา กรุงเทพมหานคร 10260', '[{\"paymentDate\":\"15/05/2025\",\"amount\":9000,\"withholdingTax\":630}]', '9630.00', '630.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505004\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT35 บริษัท พิบบี้ จำกัด\",\"taxId\":\"0105556059178\",\"address\":\"เลขที่ 1588/4 ถนน เทพรัตน แขวง บางนาใต้ เขตบางนา กรุงเทพมหานคร 10260\"},\"paymentTypes\":[{\"paymentDate\":\"15/05/2025\",\"amount\":9000,\"withholdingTax\":630}],\"totalAmount\":9630,\"totalTax\":630,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1169},\"process_ms\":6300}', '2025-06-11 09:51:06'),
(43, 'OA-RE2505001_à¹à¸­à¹à¸§à¸­à¸£à¹.pdf', 'ใบเสร็จรับเงิน/ใบกำกับภาษี', '', '', 'OA-RE2505001', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT22 บริษัท โอเวอร์แลพ อาคิเทค สตูดิโอ จำกัด', '0115558014970', 'เลขที่ 114 ซอย รามคำแหง 24 แยก 6 (สงวนสิน) แขวงหัวหมาก เขตบางกะปิ กรุงเทพมหานคร 10240', '[{\"paymentDate\":\"19/05/2025\",\"amount\":2500,\"withholdingTax\":175}]', '2675.00', '175.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน/ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"OA-RE2505001\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT22 บริษัท โอเวอร์แลพ อาคิเทค สตูดิโอ จำกัด\",\"taxId\":\"0115558014970\",\"address\":\"เลขที่ 114 ซอย รามคำแหง 24 แยก 6 (สงวนสิน) แขวงหัวหมาก เขตบางกะปิ กรุงเทพมหานคร 10240\"},\"paymentTypes\":[{\"paymentDate\":\"19/05/2025\",\"amount\":2500,\"withholdingTax\":175}],\"totalAmount\":2675,\"totalTax\":175,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1356},\"process_ms\":6418}', '2025-06-11 09:51:21'),
(44, 'TAX-2505015_à¸à¸²à¸à¸à¸­à¸à¹à¸¥à¸«à¸°.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505015', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT29 บริษัท บางกอกโลหะกิจเครื่องเหล็กเครื่องมือ จำกัด', '0105524009744', 'เลขที่ 325/2 ซอย พระรามที่ 2 ซอย 25 ถนน พระรามที่ 2 แขวงบางมด เขต จอมทอง กรุงเทพมหานคร 10150', '[{\"paymentDate\":\"17/05/2025\",\"amount\":28000,\"withholdingTax\":1960}]', '29960.00', '1960.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505015\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT29 บริษัท บางกอกโลหะกิจเครื่องเหล็กเครื่องมือ จำกัด\",\"taxId\":\"0105524009744\",\"address\":\"เลขที่ 325/2 ซอย พระรามที่ 2 ซอย 25 ถนน พระรามที่ 2 แขวงบางมด เขต จอมทอง กรุงเทพมหานคร 10150\"},\"paymentTypes\":[{\"paymentDate\":\"17/05/2025\",\"amount\":28000,\"withholdingTax\":1960}],\"totalAmount\":29960,\"totalTax\":1960,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1236},\"process_ms\":6183}', '2025-06-11 10:26:59'),
(45, 'TAX-2505014 - à¹à¸à¹à¸²à¹à¸à¸£à¸´à¸à¸ªà¸¸à¸.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505014', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'CH5 บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด', '0115567009509', 'เลขที่ 129/28 อาคารรัชดาออคิดทาวเวอร์ ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"23/4/2025\",\"amount\":1000,\"withholdingTax\":70}]', '1070.00', '70.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '[{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505014\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"CH5 บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด\",\"taxId\":\"0115567009509\",\"address\":\"เลขที่ 129/28 อาคารรัชดาออคิดทาวเวอร์ ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"23/4/2025\",\"amount\":1000,\"withholdingTax\":70}],\"totalAmount\":1070,\"totalTax\":70,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1202},\"process_ms\":6243},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505014\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"CH5 บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด\",\"taxId\":\"0115567009509\",\"address\":\"เลขที่ 129/28 อาคารรัชดาออคิดทาวเวอร์ ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"23/4/2025\",\"amount\":1000,\"withholdingTax\":70}],\"totalAmount\":1070,\"totalTax\":70,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1200},\"process_ms\":6161},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505014\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"CH5 บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด\",\"taxId\":\"0115567009509\",\"address\":\"เลขที่ 129/28 อาคารรัชดาออคิดทาวเวอร์ ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"23/4/2025\",\"amount\":1000,\"withholdingTax\":70}],\"totalAmount\":1070,\"totalTax\":70,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1200},\"process_ms\":7766}]', '2025-06-12 07:49:17'),
(46, 'RE-NEST202505001 - à¸«à¸¥à¸µà¹ à¹à¸«à¸£à¸´à¸.pdf', 'ใบเสร็จรับเงิน', '', '', 'RE-NEST202505001', 'บริษัท เนส คอร์ปอเรชั่น (ประเทศไทย) จำกัด', '0-1055-52045-55-5', '677/4 ซอยพิบูลอุปถัมภ์ ถนนลาดพร้าว แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310', 'บริษัท หลี่ เหริน จำกัด', '0-1055-67142-67-5', '14/63 อาคารรีเจ้นท์ โฮม (อาคาร D) ถนนสรรพาวุธ แขวงบางนาเหนือ เขตบางนา กรุงเทพมหานคร 10260', '[{\"paymentDate\":\"12/05/2568\",\"amount\":2000,\"withholdingTax\":60}]', '2000.00', '60.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '[{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"RE-NEST202505001\",\"taxDeductor\":{\"name\":\"บริษัท เนส คอร์ปอเรชั่น (ประเทศไทย) จำกัด\",\"taxId\":\"0-1055-52045-55-5\",\"address\":\"677/4 ซอยพิบูลอุปถัมภ์ ถนนลาดพร้าว แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"taxpayer\":{\"name\":\"บริษัท หลี่ เหริน จำกัด\",\"taxId\":\"0-1055-67142-67-5\",\"address\":\"14/63 อาคารรีเจ้นท์ โฮม (อาคาร D) ถนนสรรพาวุธ แขวงบางนาเหนือ เขตบางนา กรุงเทพมหานคร 10260\"},\"paymentTypes\":[{\"paymentDate\":\"12/05/2568\",\"amount\":2000,\"withholdingTax\":60}],\"totalAmount\":2000,\"totalTax\":60,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1538},\"process_ms\":6272},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"RE-NEST202505001\",\"taxDeductor\":{\"name\":\"บริษัท เนส คอร์ปอเรชั่น (ประเทศไทย) จำกัด\",\"taxId\":\"0-1055-52045-55-5\",\"address\":\"677/4 ซอยพิบูลอุปถัมภ์ ถนนลาดพร้าว แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"taxpayer\":{\"name\":\"บริษัท หลี่ เหริน จำกัด\",\"taxId\":\"0-1055-67142-67-5\",\"address\":\"14/63 อาคารรีเจ้นท์ โฮม (อาคาร D) ถนนสรรพาวุธ แขวงบางนาเหนือ เขตบางนา กรุงเทพมหานคร 10260\"},\"paymentTypes\":[{\"paymentDate\":\"12/05/2568\",\"amount\":2000,\"withholdingTax\":60}],\"totalAmount\":2000,\"totalTax\":60,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"โอนเงิน\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1533},\"process_ms\":6590}]', '2025-06-12 09:13:20');
INSERT INTO `ocrtaxcert` (`id`, `filename`, `document_type`, `document_form`, `book_number`, `document_number`, `tax_deductor_name`, `tax_deductor_tax_id`, `tax_deductor_address`, `taxpayer_name`, `taxpayer_tax_id`, `taxpayer_address`, `payment_types`, `total_amount`, `total_tax`, `social_security_amount`, `social_security_year`, `tax_payer_method`, `jsonraw`, `created_at`) VALUES
(47, 'TAX-2505016 - Over Lap.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505016', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT22 บริษัท โอเวอร์แลพ อาคิเทค สตูดิโอ จำกัด', '0115558014970', 'เลขที่ 114 ซอย รามคำแหง 24 แยก 6 (สงวนสิน) แขวงหัวหมาก เขตบางกะปิ กรุงเทพมหานคร 10240', '[{\"paymentDate\":\"19/05/2025\",\"amount\":2500,\"withholdingTax\":175}]', '2675.00', '175.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '[{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505016\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT22 บริษัท โอเวอร์แลพ อาคิเทค สตูดิโอ จำกัด\",\"taxId\":\"0115558014970\",\"address\":\"เลขที่ 114 ซอย รามคำแหง 24 แยก 6 (สงวนสิน) แขวงหัวหมาก เขตบางกะปิ กรุงเทพมหานคร 10240\"},\"paymentTypes\":[{\"paymentDate\":\"19/05/2025\",\"amount\":2500,\"withholdingTax\":175}],\"totalAmount\":2675,\"totalTax\":175,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1188},\"process_ms\":6330},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน/ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505016\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT22 บริษัท โอเวอร์แลพ อาคิเทค สตูดิโอ จำกัด\",\"taxId\":\"0115558014970\",\"address\":\"เลขที่ 114 ซอย รามคำแหง 24 แยก 6 (สงวนสิน) แขวงหัวหมาก เขตบางกะปิ กรุงเทพมหานคร 10240\"},\"paymentTypes\":[{\"paymentDate\":\"19/05/2025\",\"amount\":2500,\"withholdingTax\":175}],\"totalAmount\":2675,\"totalTax\":175,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1186},\"process_ms\":6406},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน/ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505016\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT22 บริษัท โอเวอร์แลพ อาคิเทค สตูดิโอ จำกัด\",\"taxId\":\"0115558014970\",\"address\":\"เลขที่ 114 ซอย รามคำแหง 24 แยก 6 (สงวนสิน) แขวงหัวหมาก เขตบางกะปิ กรุงเทพมหานคร 10240\"},\"paymentTypes\":[{\"paymentDate\":\"19/05/2025\",\"amount\":2500,\"withholdingTax\":175}],\"totalAmount\":2675,\"totalTax\":175,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":null},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1186},\"process_ms\":6406}]', '2025-06-18 04:14:10'),
(48, 'TAX-2505018 - à¹à¸à¸£à¸§.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505018', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT17 บริษัท แพรว 888 จำกัด', '0105553079712', 'เลขที่ 100/2 หมู่ 2 ซอย แจ้งวัฒนะ 10 ถนน แจ้งวัฒนะ แขวงทุ่งสองห้อง เขต หลักสี่ กรุงเทพมหานคร 10210', '[{\"paymentDate\":\"10/05/2025\",\"amount\":7000,\"withholdingTax\":490}]', '7490.00', '490.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '[{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505018\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT17 บริษัท แพรว 888 จำกัด\",\"taxId\":\"0105553079712\",\"address\":\"เลขที่ 100/2 หมู่ 2 ซอย แจ้งวัฒนะ 10 ถนน แจ้งวัฒนะ แขวงทุ่งสองห้อง เขต หลักสี่ กรุงเทพมหานคร 10210\"},\"paymentTypes\":[{\"paymentDate\":\"10/05/2025\",\"amount\":7000,\"withholdingTax\":490}],\"totalAmount\":7490,\"totalTax\":490,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1155},\"process_ms\":6311},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505018\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT17 บริษัท แพรว 888 จำกัด\",\"taxId\":\"0105553079712\",\"address\":\"เลขที่ 100/2 หมู่ 2 ซอย แจ้งวัฒนะ 10 ถนน แจ้งวัฒนะ แขวงทุ่งสองห้อง เขต หลักสี่ กรุงเทพมหานคร 10210\"},\"paymentTypes\":[{\"paymentDate\":\"10/05/2025\",\"amount\":7000,\"withholdingTax\":490}],\"totalAmount\":7490,\"totalTax\":490,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1153},\"process_ms\":6528},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505018\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT17 บริษัท แพรว 888 จำกัด\",\"taxId\":\"0105553079712\",\"address\":\"เลขที่ 100/2 หมู่ 2 ซอย แจ้งวัฒนะ 10 ถนน แจ้งวัฒนะ แขวงทุ่งสองห้อง เขต หลักสี่ กรุงเทพมหานคร 10210\"},\"paymentTypes\":[{\"paymentDate\":\"10/05/2025\",\"amount\":7000,\"withholdingTax\":490}],\"totalAmount\":7490,\"totalTax\":490,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1153},\"process_ms\":6528}]', '2025-06-18 08:03:08'),
(49, 'TAX-2505017 - YIS.pdf', 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '', '', 'TAX-2505017', 'ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.', '0105538002364', '677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320', 'OT6 บริษัท เยส อิท สมาร์ท จำกัด', '0105554150372', 'เลขที่ 114/28 หมู่ 9 ตำบลห้วยใหญ่ อำเภอบางละมุง จังหวัดชลบุรี 20150', '[{\"paymentDate\":\"19/05/2025\",\"amount\":7000,\"withholdingTax\":490}]', '7490.00', '490.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '[{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบกำกับภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505017\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT6 บริษัท เยส อิท สมาร์ท จำกัด\",\"taxId\":\"0105554150372\",\"address\":\"เลขที่ 114/28 หมู่ 9 ตำบลห้วยใหญ่ อำเภอบางละมุง จังหวัดชลบุรี 20150\"},\"paymentTypes\":[{\"paymentDate\":\"19/05/2025\",\"amount\":7000,\"withholdingTax\":490}],\"totalAmount\":7490,\"totalTax\":490,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1323},\"process_ms\":6545},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505017\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT6 บริษัท เยส อิท สมาร์ท จำกัด\",\"taxId\":\"0105554150372\",\"address\":\"เลขที่ 114/28 หมู่ 9 ตำบลห้วยใหญ่ อำเภอบางละมุง จังหวัดชลบุรี 20150\"},\"paymentTypes\":[{\"paymentDate\":\"19/05/2025\",\"amount\":7000,\"withholdingTax\":490}],\"totalAmount\":7490,\"totalTax\":490,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1321},\"process_ms\":6248},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบเสร็จรับเงิน / ใบแจ้งหนี้ภาษี\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX-2505017\",\"taxDeductor\":{\"name\":\"ORNANONG ACCOUNTING AND AUDIT OFFICE CO., LTD.\",\"taxId\":\"0105538002364\",\"address\":\"677/5 Soi Phibun Uppatham, Samsennok Subdistrict, Huai Khwang District, Bangkok Thailand 10320\"},\"taxpayer\":{\"name\":\"OT6 บริษัท เยส อิท สมาร์ท จำกัด\",\"taxId\":\"0105554150372\",\"address\":\"เลขที่ 114/28 หมู่ 9 ตำบลห้วยใหญ่ อำเภอบางละมุง จังหวัดชลบุรี 20150\"},\"paymentTypes\":[{\"paymentDate\":\"19/05/2025\",\"amount\":7000,\"withholdingTax\":490}],\"totalAmount\":7490,\"totalTax\":490,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1321},\"process_ms\":6248}]', '2025-06-18 08:03:24'),
(50, 'TAX2025050006_à¸à¸£à¸´à¸©à¸±à¸ à¹à¸à¹à¸²à¹à¸à¸£à¸´à¸à¸ªà¸¸à¸ à¹à¸à¸£à¸à¸à¸´à¹à¸ à¸à¸³à¸à¸±à¸.pdf', 'ใบกำกับภาษี/ใบเสร็จรับเงิน', '', '', 'TAX2025050006', 'บริษัท บี.โอ.เอส.เอส. ออดิท แอนด์ แอดไวเซอรี่ จำกัด', '0105556080827', '129/28 อาคารรัชดาออร์คิด ทาวเวอร์ ชั้นที่ 5 ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310', 'บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด', '0115567009509', '129/28 อาคารรัชดาออร์คิด ชั้นที่ 5 ซอยหัสดิเสวี ถนนสุทธิสารวินิจฉัย แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310', '[{\"paymentDate\":\"31/05/2025\",\"amount\":3640,\"withholdingTax\":105}]', '3640.00', '245.00', '0.00', 0, 'หักภาษี ณ ที่จ่าย', '[{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบกำกับภาษี/ใบเสร็จรับเงิน\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX2025050006\",\"taxDeductor\":{\"name\":\"บริษัท บี.โอ.เอส.เอส. ออดิท แอนด์ แอดไวเซอรี่ จำกัด\",\"taxId\":\"0105556080827\",\"address\":\"129/28 อาคารรัชดาออร์คิด ทาวเวอร์ ชั้นที่ 5 ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"taxpayer\":{\"name\":\"บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด\",\"taxId\":\"0115567009509\",\"address\":\"129/28 อาคารรัชดาออร์คิด ชั้นที่ 5 ซอยหัสดิเสวี ถนนสุทธิสารวินิจฉัย แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"31/05/2025\",\"amount\":3640,\"withholdingTax\":105}],\"totalAmount\":3640,\"totalTax\":245,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1250},\"process_ms\":6729},{\"message\":\"success\",\"raw\":{},\"processed\":{\"documentType\":\"ใบกำกับภาษี/ใบเสร็จรับเงิน\",\"documentForm\":null,\"bookNumber\":null,\"documentNumber\":\"TAX2025050006\",\"taxDeductor\":{\"name\":\"บริษัท บี.โอ.เอส.เอส. ออดิท แอนด์ แอดไวเซอรี่ จำกัด\",\"taxId\":\"0105556080827\",\"address\":\"129/28 อาคารรัชดาออร์คิด ทาวเวอร์ ชั้นที่ 5 ซอยหัสดิเสวี แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"taxpayer\":{\"name\":\"บริษัท เก้าเจริญสุข เทรดดิ้ง จำกัด\",\"taxId\":\"0115567009509\",\"address\":\"129/28 อาคารรัชดาออร์คิด ชั้นที่ 5 ซอยหัสดิเสวี ถนนสุทธิสารวินิจฉัย แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310\"},\"paymentTypes\":[{\"paymentDate\":\"31/05/2025\",\"amount\":3640,\"withholdingTax\":105}],\"totalAmount\":3640,\"totalTax\":245,\"socialSecurity\":{\"amount\":null,\"year\":null},\"taxPayerMethod\":\"หักภาษี ณ ที่จ่าย\"},\"template\":\"tax-deduction-certificate-prd\",\"iapp\":{\"page\":1,\"char\":1249},\"process_ms\":6065}]', '2025-06-19 03:16:56');

-- --------------------------------------------------------

--
-- Table structure for table `ocrtaxcert_payments`
--

CREATE TABLE `ocrtaxcert_payments` (
  `id` int(11) NOT NULL,
  `tax_cert_id` int(11) DEFAULT NULL,
  `payment_date` date DEFAULT NULL,
  `amount` decimal(12,2) DEFAULT NULL,
  `withholding_tax` decimal(12,2) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `ocrtaxcert_payments`
--

INSERT INTO `ocrtaxcert_payments` (`id`, `tax_cert_id`, `payment_date`, `amount`, `withholding_tax`) VALUES
(40, 19, '2025-01-27', '3000.00', '210.00'),
(41, 20, '2568-01-31', '50000.00', '1500.00'),
(42, 21, '2025-01-10', '33644.86', '0.00'),
(43, 22, '2025-04-15', '14000.00', '0.00'),
(44, 22, '2025-04-15', '2000.00', '0.00'),
(45, 22, '2025-04-15', '1000.00', '0.00'),
(46, 23, '2568-05-28', '5820.00', '180.00'),
(47, 24, '2568-05-30', '7760.00', '240.00'),
(48, 25, '2568-05-26', '11640.00', '0.00'),
(49, 26, '2568-06-10', '20000.00', '600.00'),
(50, 27, '2568-05-28', '3880.00', '120.00'),
(51, 29, '2025-05-14', '1000.00', '70.00'),
(52, 29, '2025-05-16', '1000.00', '70.00'),
(53, 30, '2025-05-27', '9000.00', '630.00'),
(54, 31, '2025-05-27', '9000.00', '630.00'),
(55, 32, '2025-05-31', '2000.00', '140.00'),
(56, 33, '2025-05-31', '1000.00', '70.00'),
(57, 34, '2025-05-12', '7000.00', '560.00'),
(58, 34, '2025-05-12', '1000.00', '80.00'),
(59, 35, '2025-05-30', '10000.00', '700.00'),
(60, 36, '2025-05-13', '6500.00', '455.00'),
(61, 37, '2025-06-10', '29960.00', '840.00'),
(62, 39, '2025-05-10', '7000.00', '210.00'),
(63, 40, '2025-05-19', '4000.00', '280.00'),
(64, 41, '2025-05-08', '14000.00', '0.00'),
(65, 41, '2025-05-08', '2000.00', '0.00'),
(66, 41, '2025-05-08', '1000.00', '0.00'),
(67, 42, '2025-05-15', '9000.00', '630.00'),
(68, 43, '2025-05-19', '2500.00', '175.00'),
(69, 44, '2025-05-17', '28000.00', '1960.00'),
(70, 45, '2025-04-23', '1000.00', '70.00'),
(71, 46, '2568-05-12', '2000.00', '60.00'),
(72, 47, '2025-05-19', '2500.00', '175.00'),
(73, 48, '2025-05-10', '7000.00', '490.00'),
(74, 49, '2025-05-19', '7000.00', '490.00'),
(75, 50, '2025-05-31', '3640.00', '105.00');

-- --------------------------------------------------------

--
-- Table structure for table `ocr_credit_docs`
--

CREATE TABLE `ocr_credit_docs` (
  `id` int(11) NOT NULL,
  `filename` varchar(255) DEFAULT NULL,
  `card_holder_name` varchar(255) DEFAULT NULL,
  `card_number` varchar(32) DEFAULT NULL,
  `bank_name` varchar(255) DEFAULT NULL,
  `bank_address` text DEFAULT NULL,
  `bank_tax_id` varchar(20) DEFAULT NULL,
  `bank_phone` varchar(50) DEFAULT NULL,
  `statement_type` varchar(100) DEFAULT NULL,
  `statement_date` date DEFAULT NULL,
  `due_date` date DEFAULT NULL,
  `closing_date` date DEFAULT NULL,
  `credit_limit` decimal(12,2) DEFAULT NULL,
  `new_balance_payment` decimal(12,2) DEFAULT NULL,
  `minimum_payment_due` decimal(12,2) DEFAULT NULL,
  `interest_rate` decimal(5,2) DEFAULT NULL,
  `payment_account_no` varchar(50) DEFAULT NULL,
  `previous_balance` decimal(12,2) DEFAULT NULL,
  `this_period_balance` decimal(12,2) DEFAULT NULL,
  `total_payments` decimal(12,2) DEFAULT NULL,
  `total_interest_charges` decimal(12,2) DEFAULT NULL,
  `reward_points` int(11) DEFAULT NULL,
  `reward_earned` int(11) DEFAULT NULL,
  `reward_bonus` int(11) DEFAULT NULL,
  `reward_redeemed` int(11) DEFAULT NULL,
  `reward_outstanding` int(11) DEFAULT NULL,
  `barcode_no` varchar(128) DEFAULT NULL,
  `jsonraw` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`jsonraw`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `ocr_credit_docs`
--

INSERT INTO `ocr_credit_docs` (`id`, `filename`, `card_holder_name`, `card_number`, `bank_name`, `bank_address`, `bank_tax_id`, `bank_phone`, `statement_type`, `statement_date`, `due_date`, `closing_date`, `credit_limit`, `new_balance_payment`, `minimum_payment_due`, `interest_rate`, `payment_account_no`, `previous_balance`, `this_period_balance`, `total_payments`, `total_interest_charges`, `reward_points`, `reward_earned`, `reward_bonus`, `reward_redeemed`, `reward_outstanding`, `barcode_no`, `jsonraw`, `created_at`) VALUES
(1, 'img-522134140-0002_0.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'รายการเดินบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการเดินบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"22-01-24\",\"postingDate\":null,\"description\":\"Beginning Balance\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":780128.02},{\"transactionDate\":\"22-01-24\",\"postingDate\":\"19:07\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-14373},{\"transactionDate\":\"25-01-24\",\"postingDate\":\"16:48\",\"description\":\"Trade Finance Transfer\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-35850},{\"transactionDate\":\"25-01-24\",\"postingDate\":\"17:25\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3600},{\"transactionDate\":\"26-01-24\",\"postingDate\":\"16:59\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1227},{\"transactionDate\":\"26-01-24\",\"postingDate\":\"19:08\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-11730},{\"transactionDate\":\"27-01-24\",\"postingDate\":\"11:15\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3000},{\"transactionDate\":\"29-01-24\",\"postingDate\":\"14:12\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-9900},{\"transactionDate\":\"29-01-24\",\"postingDate\":\"19:35\",\"description\":\"Transfer Deposit\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":41198.94},{\"transactionDate\":\"29-01-24\",\"postingDate\":\"21:07\",\"description\":\"Transfer Deposit\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":34183.39},{\"transactionDate\":\"29-01-24\",\"postingDate\":\"22:22\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10290},{\"transactionDate\":\"29-01-24\",\"postingDate\":\"22:23\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-8900},{\"transactionDate\":\"31-01-24\",\"postingDate\":\"15:28\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-20599.47},{\"transactionDate\":\"31-01-24\",\"postingDate\":\"15:38\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-17091.7},{\"transactionDate\":\"31-01-24\",\"postingDate\":\"16:11\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-13300},{\"transactionDate\":\"31-01-24\",\"postingDate\":\"16:11\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-11875},{\"transactionDate\":\"31-01-24\",\"postingDate\":\"16:17\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-15200},{\"transactionDate\":\"31-01-24\",\"postingDate\":\"16:19\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-12350}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":1822},\"process_ms\":27393}', '2025-05-30 07:19:15'),
(2, 'img-405114508-0001.jpg', 'บจก. ฉางอัน เมดิคอล', NULL, 'ธนาคารกสิกรไทย', '400/22 ถนนพหลโยธิน แขวงสามเสนใน เขตพญาไท กรุงเทพฯ 10400', '0107536000315', NULL, 'รายการเดินบัญชีเงินฝากออมทรัพย์ (มีรายละเอียด)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '229300.95', NULL, '613532.30', NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการเดินบัญชีเงินฝากออมทรัพย์ (มีรายละเอียด)\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":\"บจก. ฉางอัน เมดิคอล\",\"bankName\":\"ธนาคารกสิกรไทย\",\"bankAddress\":\"400/22 ถนนพหลโยธิน แขวงสามเสนใน เขตพญาไท กรุงเทพฯ 10400\",\"bankTaxID\":\"0107536000315\",\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"01-02-24\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"02-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":8000},{\"transactionDate\":\"02-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":19136},{\"transactionDate\":\"02-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1213},{\"transactionDate\":\"03-02-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":68477.92},{\"transactionDate\":\"03-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":5500},{\"transactionDate\":\"05-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":34238.96},{\"transactionDate\":\"05-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":21480},{\"transactionDate\":\"05-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1000},{\"transactionDate\":\"05-02-24\",\"postingDate\":null,\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":400},{\"transactionDate\":\"06-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2000},{\"transactionDate\":\"07-02-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":348.96},{\"transactionDate\":\"07-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2101},{\"transactionDate\":\"10-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4178},{\"transactionDate\":\"10-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":5083.56},{\"transactionDate\":\"12-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":12222},{\"transactionDate\":\"12-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":7680},{\"transactionDate\":\"14-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":3500},{\"transactionDate\":\"16-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":50000},{\"transactionDate\":\"16-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":5595},{\"transactionDate\":\"16-02-24\",\"postingDate\":null,\"description\":\"หักเงินธุรกรรม ตปท.\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":253000},{\"transactionDate\":\"20-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":8000},{\"transactionDate\":\"20-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":11437},{\"transactionDate\":\"20-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2675},{\"transactionDate\":\"20-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2600},{\"transactionDate\":\"20-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":492.78},{\"transactionDate\":\"20-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":15680},{\"transactionDate\":\"21-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1500},{\"transactionDate\":\"22-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":77220},{\"transactionDate\":\"24-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":3100},{\"transactionDate\":\"24-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1000},{\"transactionDate\":\"28-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":3500},{\"transactionDate\":\"28-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":40000},{\"transactionDate\":\"28-02-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":33446.02},{\"transactionDate\":\"29-02-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10000}],\"payments_adjustment_others\":[],\"previousBalance\":229300.95,\"thisPeriodBalance\":null,\"totalPayments\":613532.3,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":4115},\"process_ms\":29116}', '2025-05-30 08:07:24'),
(3, '0202.png', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดรายการ', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดรายการ\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"01-02-24\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":666224.18},{\"transactionDate\":\"02-02-24\",\"postingDate\":\"02-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-8000},{\"transactionDate\":\"02-02-24\",\"postingDate\":\"02-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-19136},{\"transactionDate\":\"02-02-24\",\"postingDate\":\"02-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1213},{\"transactionDate\":\"03-02-24\",\"postingDate\":\"03-02-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":68477.92},{\"transactionDate\":\"03-02-24\",\"postingDate\":\"03-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5500},{\"transactionDate\":\"05-02-24\",\"postingDate\":\"05-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-34238.96},{\"transactionDate\":\"05-02-24\",\"postingDate\":\"05-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-21480},{\"transactionDate\":\"05-02-24\",\"postingDate\":\"05-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1000},{\"transactionDate\":\"06-02-24\",\"postingDate\":\"06-02-24\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-400},{\"transactionDate\":\"06-02-24\",\"postingDate\":\"06-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2000},{\"transactionDate\":\"07-02-24\",\"postingDate\":\"07-02-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":348.96},{\"transactionDate\":\"07-02-24\",\"postingDate\":\"07-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2101},{\"transactionDate\":\"10-02-24\",\"postingDate\":\"10-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4178},{\"transactionDate\":\"10-02-24\",\"postingDate\":\"10-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5083.56},{\"transactionDate\":\"12-02-24\",\"postingDate\":\"12-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-12222},{\"transactionDate\":\"12-02-24\",\"postingDate\":\"12-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-7680},{\"transactionDate\":\"14-02-24\",\"postingDate\":\"14-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3500},{\"transactionDate\":\"16-02-24\",\"postingDate\":\"16-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-50000},{\"transactionDate\":\"16-02-24\",\"postingDate\":\"16-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5595},{\"transactionDate\":\"16-02-24\",\"postingDate\":\"16-02-24\",\"description\":\"หักเงินธุรกรรม ตปท.\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-253000},{\"transactionDate\":\"20-02-24\",\"postingDate\":\"20-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-8000},{\"transactionDate\":\"20-02-24\",\"postingDate\":\"20-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-11437},{\"transactionDate\":\"20-02-24\",\"postingDate\":\"20-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2675},{\"transactionDate\":\"20-02-24\",\"postingDate\":\"20-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2600},{\"transactionDate\":\"20-02-24\",\"postingDate\":\"20-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-492.78},{\"transactionDate\":\"20-02-24\",\"postingDate\":\"20-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-15680},{\"transactionDate\":\"21-02-24\",\"postingDate\":\"21-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1500},{\"transactionDate\":\"22-02-24\",\"postingDate\":\"22-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-77220},{\"transactionDate\":\"24-02-24\",\"postingDate\":\"24-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3100},{\"transactionDate\":\"24-02-24\",\"postingDate\":\"24-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1000},{\"transactionDate\":\"28-02-24\",\"postingDate\":\"28-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3500},{\"transactionDate\":\"28-02-24\",\"postingDate\":\"28-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-40000},{\"transactionDate\":\"28-02-24\",\"postingDate\":\"28-02-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":33446.02},{\"transactionDate\":\"29-02-24\",\"postingDate\":\"29-02-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10000}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3154},\"process_ms\":32130}', '2025-05-30 08:14:37'),
(4, 'img-430151923-0001.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'รายการเดินบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการเดินบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"01-03-24\",\"postingDate\":null,\"description\":\"Beginning Balance\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":229900.95},{\"transactionDate\":\"01-03-24\",\"postingDate\":\"14:40\",\"description\":\"Transter Withdrawal HS 2024-44\",\"foreignAmount\":16723.01,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"01-03-24\",\"postingDate\":\"14:49\",\"description\":\"Transter Withdrawal\",\"foreignAmount\":37188.09,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"01-03-24\",\"postingDate\":\"18:05\",\"description\":\"Transter Withdrawal\",\"foreignAmount\":52725,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"02-03-24\",\"postingDate\":\"09:47\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":8000,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"02-03-24\",\"postingDate\":\"14:40\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":5000,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"03-03-24\",\"postingDate\":\"14:34\",\"description\":\"Transfor Withdrawal\",\"foreignAmount\":94330,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"04-03-24\",\"postingDate\":\"15:04\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":6500,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"04-03-24\",\"postingDate\":\"15:29\",\"description\":\"Transfer Deposit\",\"foreignAmount\":100000,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"04-03-24\",\"postingDate\":\"15:37\",\"description\":\"Transter Withdrawal\",\"foreignAmount\":8500,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"05-03-24\",\"postingDate\":\"11:12\",\"description\":\"Transfer Deposit\",\"foreignAmount\":81553.98,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"05-03-24\",\"postingDate\":\"15:26\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":20000,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"05-03-24\",\"postingDate\":\"15:27\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":12000,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"06-03-24\",\"postingDate\":\"10:13\",\"description\":\"Transfer Deposit\",\"foreignAmount\":241.83,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"06-03-24\",\"postingDate\":\"16:53\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":1290,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"06-03-24\",\"postingDate\":\"21:11\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":4500,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"07-03-24\",\"postingDate\":\"17:03\",\"description\":\"Transler Withdrawal\",\"foreignAmount\":533,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"07-03-24\",\"postingDate\":\"17:04\",\"description\":\"Transler Withdrawal\",\"foreignAmount\":934,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"07-03-24\",\"postingDate\":\"17:06\",\"description\":\"Transfc: Withdrawal\",\"foreignAmount\":2086,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"08-03-24\",\"postingDate\":\"00:46\",\"description\":\"Transter Withdrawal\",\"foreignAmount\":81553.98,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"09-03-24\",\"postingDate\":\"08:57\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":2000,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"10-03-24\",\"postingDate\":\"11:07\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":5000,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"10-03-24\",\"postingDate\":\"11:09\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":2000,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"10-03-24\",\"postingDate\":\"12:19\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":13300,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"12-03-24\",\"postingDate\":\"01:01\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":11185.31,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"12-03-24\",\"postingDate\":\"10:37\",\"description\":\"Transfer Deposit\",\"foreignAmount\":100000,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"12-03-24\",\"postingDate\":\"10:40\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":70290,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"13-03-24\",\"postingDate\":\"17:36\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":12483,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"15-03-24\",\"postingDate\":\"13:36\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":1290,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"16-03-24\",\"postingDate\":\"12:29\",\"description\":\"Transler Wildrawal\",\"foreignAmount\":3500,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"19-03-24\",\"postingDate\":\"12:47\",\"description\":\"Transle Withdrawal\",\"foreignAmount\":8500,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"21-03-24\",\"postingDate\":\"15:17\",\"description\":\"Transte: Withdrawal\",\"foreignAmount\":12760.5,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"21-03-24\",\"postingDate\":\"16:02\",\"description\":\"Transfor Withdrawal\",\"foreignAmount\":8600,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"28-03-24\",\"postingDate\":\"20:46\",\"description\":\"Transfer Deposit\",\"foreignAmount\":50000,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"26-03-24\",\"postingDate\":\"21:03\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":9179.3,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"26-03-24\",\"postingDate\":\"21:05\",\"description\":\"Transle: Withdrawal\",\"foreignAmount\":2600,\"foreignCurrencyCode\":null,\"amountTHB\":null}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3465},\"process_ms\":28088}', '2025-05-30 08:31:06'),
(5, 'img-430151923-0002.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'รายการเดินบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการเดินบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"26-03-24\",\"postingDate\":null,\"description\":\"Beginning Balance\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":42666.48},{\"transactionDate\":\"26-03-24\",\"postingDate\":\"21:07\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5885},{\"transactionDate\":\"26-03-24\",\"postingDate\":\"22:21\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-6480.01},{\"transactionDate\":\"29-03-24\",\"postingDate\":\"09:25\",\"description\":\"Transfer Deposit\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":50000},{\"transactionDate\":\"29-03-24\",\"postingDate\":\"09:38\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-15200},{\"transactionDate\":\"29-03-24\",\"postingDate\":\"09:38\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-13300},{\"transactionDate\":\"29-03-24\",\"postingDate\":\"09:39\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-12350},{\"transactionDate\":\"29-03-24\",\"postingDate\":\"09:40\",\"description\":\"Transfer Withdrawal\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-11875},{\"transactionDate\":\"29-03-24\",\"postingDate\":\"13:31\",\"description\":\"Transfer Deposit\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":7860.46},{\"transactionDate\":\"29-03-24\",\"postingDate\":\"13:31\",\"description\":\"Transfer Deposit\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":35309.29},{\"transactionDate\":\"30-03-24\",\"postingDate\":\"10:45\",\"description\":\"Transfer Deposit\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":11866.01}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":1077},\"process_ms\":26185}', '2025-05-30 09:03:02'),
(6, 'img-530163327-0001.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'รายการเดินบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการเดินบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"01-04-24\",\"postingDate\":\"01-04-24\",\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":null},{\"transactionDate\":\"01-04-24\",\"postingDate\":\"01-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":70290},{\"transactionDate\":\"02-04-24\",\"postingDate\":\"02-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":8000},{\"transactionDate\":\"02-04-24\",\"postingDate\":\"02-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1290},{\"transactionDate\":\"04-04-24\",\"postingDate\":\"04-04-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":154.78},{\"transactionDate\":\"04-04-24\",\"postingDate\":\"04-04-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":44651.12},{\"transactionDate\":\"05-04-24\",\"postingDate\":\"05-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1732},{\"transactionDate\":\"05-04-24\",\"postingDate\":\"05-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1668},{\"transactionDate\":\"06-04-24\",\"postingDate\":\"06-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":14485},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"โอนเงิน ตปท./ชำระLC\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":500},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":499918.8},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":20246},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":13500},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":6500},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":7779.73},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":3745},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2600},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1750},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":5933.01},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":21584.88},{\"transactionDate\":\"22-04-24\",\"postingDate\":\"22-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":22325.56},{\"transactionDate\":\"26-04-24\",\"postingDate\":\"26-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4500},{\"transactionDate\":\"27-04-24\",\"postingDate\":\"27-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":15785},{\"transactionDate\":\"27-04-24\",\"postingDate\":\"27-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":53472.5},{\"transactionDate\":\"28-04-24\",\"postingDate\":\"28-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":250000},{\"transactionDate\":\"30-04-24\",\"postingDate\":\"30-04-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":33737.49},{\"transactionDate\":\"30-04-24\",\"postingDate\":\"30-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":15200},{\"transactionDate\":\"30-04-24\",\"postingDate\":\"30-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":13300},{\"transactionDate\":\"30-04-24\",\"postingDate\":\"30-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":12350},{\"transactionDate\":\"30-04-24\",\"postingDate\":\"30-04-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":11875}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":2693},\"process_ms\":21268}', '2025-05-30 09:11:25'),
(7, 'à¹à¸à¸·à¸­à¸5.png', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดรายการ', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดรายการ\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"01-05-24\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":86662.74},{\"transactionDate\":\"01-05-24\",\"postingDate\":\"01-05-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":52395.55},{\"transactionDate\":\"01-05-24\",\"postingDate\":\"01-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3500},{\"transactionDate\":\"02-05-24\",\"postingDate\":\"02-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4000},{\"transactionDate\":\"04-05-24\",\"postingDate\":\"04-05-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":200000},{\"transactionDate\":\"04-05-24\",\"postingDate\":\"04-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-133450},{\"transactionDate\":\"04-05-24\",\"postingDate\":\"04-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-8500},{\"transactionDate\":\"05-05-24\",\"postingDate\":\"05-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-8095},{\"transactionDate\":\"05-05-24\",\"postingDate\":\"05-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-8000},{\"transactionDate\":\"06-05-24\",\"postingDate\":\"06-05-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":155.2},{\"transactionDate\":\"07-05-24\",\"postingDate\":\"07-05-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":98744.24},{\"transactionDate\":\"09-05-24\",\"postingDate\":\"09-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1000},{\"transactionDate\":\"09-05-24\",\"postingDate\":\"09-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10000},{\"transactionDate\":\"09-05-24\",\"postingDate\":\"09-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4000},{\"transactionDate\":\"09-05-24\",\"postingDate\":\"09-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5220},{\"transactionDate\":\"09-05-24\",\"postingDate\":\"09-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-26197.78},{\"transactionDate\":\"09-05-24\",\"postingDate\":\"09-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-16868.75},{\"transactionDate\":\"09-05-24\",\"postingDate\":\"09-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-49372.12},{\"transactionDate\":\"13-05-24\",\"postingDate\":\"13-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-8500},{\"transactionDate\":\"13-05-24\",\"postingDate\":\"13-05-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":100000},{\"transactionDate\":\"13-05-24\",\"postingDate\":\"13-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-128010},{\"transactionDate\":\"13-05-24\",\"postingDate\":\"13-05-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":469.97},{\"transactionDate\":\"14-05-24\",\"postingDate\":\"14-05-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1571.14},{\"transactionDate\":\"16-05-24\",\"postingDate\":\"16-05-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":3430.77},{\"transactionDate\":\"16-05-24\",\"postingDate\":\"16-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10486},{\"transactionDate\":\"17-05-24\",\"postingDate\":\"17-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4000},{\"transactionDate\":\"17-05-24\",\"postingDate\":\"17-05-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":12071},{\"transactionDate\":\"17-05-24\",\"postingDate\":\"17-05-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2060.28},{\"transactionDate\":\"19-05-24\",\"postingDate\":\"19-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-8500},{\"transactionDate\":\"19-05-24\",\"postingDate\":\"19-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-50000},{\"transactionDate\":\"19-05-24\",\"postingDate\":\"19-05-24\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":200000},{\"transactionDate\":\"19-05-24\",\"postingDate\":\"19-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-98940},{\"transactionDate\":\"19-05-24\",\"postingDate\":\"19-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-8000},{\"transactionDate\":\"19-05-24\",\"postingDate\":\"19-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-7534.78},{\"transactionDate\":\"19-05-24\",\"postingDate\":\"19-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2600},{\"transactionDate\":\"19-05-24\",\"postingDate\":\"19-05-24\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3640}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3185},\"process_ms\":24140}', '2025-05-30 09:27:23'),
(8, '0502.png', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"19-05-24\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":148546.46},{\"transactionDate\":\"20-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-30000},{\"transactionDate\":\"20-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-24000},{\"transactionDate\":\"21-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1004.04},{\"transactionDate\":\"25-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":863.06},{\"transactionDate\":\"25-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1216.85},{\"transactionDate\":\"25-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":80},{\"transactionDate\":\"25-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2513.59},{\"transactionDate\":\"28-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-15000},{\"transactionDate\":\"28-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3305},{\"transactionDate\":\"28-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":250000},{\"transactionDate\":\"28-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1700},{\"transactionDate\":\"29-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":38556.25},{\"transactionDate\":\"29-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1621.96},{\"transactionDate\":\"29-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":731.15},{\"transactionDate\":\"29-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":6604.67},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":549.4},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1994.17},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1250000},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"ถอนเงินสด\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1295060},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4032.43},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":33485.62},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":992.45},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":707},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-100000},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":3104.66},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2883.06},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-15200},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-14250},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-13300},{\"transactionDate\":\"30-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-12825},{\"transactionDate\":\"31-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-92436},{\"transactionDate\":\"31-05-24\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":92436},{\"transactionDate\":\"31-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-12436},{\"transactionDate\":\"31-05-24\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-80000}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPointsBalance\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3130},\"process_ms\":41175}', '2025-05-30 09:40:48');
INSERT INTO `ocr_credit_docs` (`id`, `filename`, `card_holder_name`, `card_number`, `bank_name`, `bank_address`, `bank_tax_id`, `bank_phone`, `statement_type`, `statement_date`, `due_date`, `closing_date`, `credit_limit`, `new_balance_payment`, `minimum_payment_due`, `interest_rate`, `payment_account_no`, `previous_balance`, `this_period_balance`, `total_payments`, `total_interest_charges`, `reward_points`, `reward_earned`, `reward_bonus`, `reward_redeemed`, `reward_outstanding`, `barcode_no`, `jsonraw`, `created_at`) VALUES
(9, 'UOB01.png', NULL, NULL, NULL, NULL, NULL, NULL, 'Statement', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '20607.91', '3809.19', '77800.01', NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"Statement\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"01/07/2024\",\"postingDate\":\"01/07/2024\",\"description\":\"MISC DR\\nTrf. Wd. Loans\\n6018061667-00001\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2100},{\"transactionDate\":\"02/07/2024\",\"postingDate\":\"02/07/2024\",\"description\":\"TRF DEP SATM\\n04B04B0A4902176\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":20000},{\"transactionDate\":\"02/07/2024\",\"postingDate\":\"02/07/2024\",\"description\":\"MISC DR\\nTrf. Wd. Loans\\n6018061659-00001\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-36800},{\"transactionDate\":\"31/07/2024\",\"postingDate\":\"31/07/2024\",\"description\":\"MISC DR\\nTrf. Wd. Loans\\n6018061667-00001\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2100},{\"transactionDate\":\"31/07/2024\",\"postingDate\":\"31/07/2024\",\"description\":\"TRF DEP SATM\\n04B04B0A7773891\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":38900},{\"transactionDate\":\"31/07/2024\",\"postingDate\":\"31/07/2024\",\"description\":\"MISC DR\\nTrf. Wd. Loans\\n6018061659-00001\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-36800},{\"transactionDate\":\"31/07/2024\",\"postingDate\":\"31/07/2024\",\"description\":\"INTEREST CREDIT\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1.29},{\"transactionDate\":\"31/07/2024\",\"postingDate\":\"31/07/2024\",\"description\":\"WITHHOLDING TAX DR\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-0.01}],\"payments_adjustment_others\":[],\"previousBalance\":20607.91,\"thisPeriodBalance\":3809.19,\"totalPayments\":77800.01,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":928},\"process_ms\":13374}', '2025-05-30 11:18:42'),
(10, 'UOB10.png', NULL, NULL, NULL, NULL, NULL, NULL, 'Statement', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '38900.01', NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"Statement\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"30/09/2024\",\"postingDate\":\"01/10/2024\",\"description\":\"TRF DEP SATM\\n04B04B0A6762183\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":36800},{\"transactionDate\":\"01/10/2024\",\"postingDate\":\"01/10/2024\",\"description\":\"MISC DR\\nTrf. Wd. Loans\\n6018061659-00001\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-36800},{\"transactionDate\":\"31/10/2024\",\"postingDate\":\"31/10/2024\",\"description\":\"MISC DR\\nTrf. Wd. Loans\\n6018061667-00001\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2100},{\"transactionDate\":\"31/10/2024\",\"postingDate\":\"31/10/2024\",\"description\":\"INTEREST CREDIT\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1.91},{\"transactionDate\":\"31/10/2024\",\"postingDate\":\"31/10/2024\",\"description\":\"WITHHOLDING TAX DR\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-0.01}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":38900.01,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":611},\"process_ms\":10474}', '2025-05-30 11:24:21'),
(11, 'UOB11.png', NULL, NULL, NULL, NULL, NULL, NULL, 'Statement', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '36800.01', NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"Statement\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"01/11/2024\",\"postingDate\":\"01/11/2024\",\"description\":\"TRF DEP SATM 04B04B0A6691687\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":36800},{\"transactionDate\":\"01/11/2024\",\"postingDate\":\"01/11/2024\",\"description\":\"MISC DR Trf. Wd. Loans 6018061659-00001\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-36800},{\"transactionDate\":\"29/11/2024\",\"postingDate\":\"29/11/2024\",\"description\":\"INTEREST CREDIT\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1.27},{\"transactionDate\":\"29/11/2024\",\"postingDate\":\"29/11/2024\",\"description\":\"WITHHOLDING TAX DR\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-0.01}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":36800.01,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":504},\"process_ms\":14475}', '2025-05-30 11:28:43'),
(12, 'img-X24084452-0003.jpg', 'บจก. ฉางอัน เมดิคอล', NULL, 'UOB', NULL, NULL, NULL, 'Account Statement', '2024-10-12', NULL, NULL, NULL, NULL, NULL, NULL, NULL, '7415.89', '6518.32', '41000.02', NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"Account Statement\",\"statementDate\":\"12/10/2024\",\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":\"บจก. ฉางอัน เมดิคอล\",\"bankName\":\"UOB\",\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"02/09/2024\",\"postingDate\":\"02/09/2024\",\"description\":\"MISC DR\\nTrf. Wd. Loans\\n6018061667-00001\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2100},{\"transactionDate\":\"03/09/2024\",\"postingDate\":\"03/09/2024\",\"description\":\"TRF DEP SATM\\n04B04B0A7982792\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":38000},{\"transactionDate\":\"03/09/2024\",\"postingDate\":\"03/09/2024\",\"description\":\"MISC DR\\nTrf. Wd. Loans\\n6018061659-00001\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-36800},{\"transactionDate\":\"30/09/2024\",\"postingDate\":\"30/09/2024\",\"description\":\"MISC DR\\nTrf. Wd. Loans\\n6018061667-00001\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2100},{\"transactionDate\":\"30/09/2024\",\"postingDate\":\"30/09/2024\",\"description\":\"INTEREST CREDIT\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2.45},{\"transactionDate\":\"30/09/2024\",\"postingDate\":\"30/09/2024\",\"description\":\"WITHHOLDING TAX DR\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-0.02}],\"payments_adjustment_others\":[],\"previousBalance\":7415.89,\"thisPeriodBalance\":6518.32,\"totalPayments\":41000.02,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":1202},\"process_ms\":26046}', '2025-05-30 11:32:04'),
(13, 'Test3.png', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดรายการ', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดรายการ\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"01-01-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":426778.79},{\"transactionDate\":\"02-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":12812},{\"transactionDate\":\"03-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":32413},{\"transactionDate\":\"03-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":17012},{\"transactionDate\":\"03-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":5243},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4250},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":51193},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2000},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5360},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3460},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5200},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2933},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3700},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4100},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4400},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3700},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2360},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4000},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2680},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3170},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3523},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3400},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2500},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2276},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2510},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2393},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2700},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2250},{\"transactionDate\":\"04-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":91747},{\"transactionDate\":\"06-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":620},{\"transactionDate\":\"06-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":40617},{\"transactionDate\":\"06-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1353},{\"transactionDate\":\"06-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":149185},{\"transactionDate\":\"06-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1560},{\"transactionDate\":\"06-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1829},{\"transactionDate\":\"06-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2720},{\"transactionDate\":\"06-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1240}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3338},\"process_ms\":23075}', '2025-06-05 08:53:02'),
(14, 'à¸ à¸²à¸à¸à¹à¸²à¸¢à¸«à¸à¹à¸²à¸à¸­ 2568-06-05 à¹à¸§à¸¥à¸² 16.04.14.png', NULL, NULL, NULL, NULL, NULL, NULL, 'รายการเดินบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการเดินบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"10-03-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":528040.63},{\"transactionDate\":\"10-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108100},{\"transactionDate\":\"10-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4320},{\"transactionDate\":\"10-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4200},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":29.59},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108.1},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"15:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":55370},{\"transactionDate\":\"12-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":98707.5},{\"transactionDate\":\"12-03-25\",\"postingDate\":\"16:02\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":15233},{\"transactionDate\":\"13-03-25\",\"postingDate\":\"11:15\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":98.71},{\"transactionDate\":\"14-03-25\",\"postingDate\":\"21:03\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":40212},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":48688},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":20007},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":86628},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108912},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":14720},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":120000},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":26388},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":52256},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":12582},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":6150},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:27\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:27\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":12.58},{\"transactionDate\":\"18-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":26.39},{\"transactionDate\":\"18-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108.91}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3085},\"process_ms\":18966}', '2025-06-05 09:06:50'),
(15, 'à¸ à¸²à¸à¸à¹à¸²à¸¢à¸«à¸à¹à¸²à¸à¸­ 2568-06-05 à¹à¸§à¸¥à¸² 16.04.14.png', NULL, NULL, NULL, NULL, NULL, NULL, 'รายการเดินบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการเดินบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"10-03-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":528040.63},{\"transactionDate\":\"10-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108100},{\"transactionDate\":\"10-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4320},{\"transactionDate\":\"10-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4200},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":29.59},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108.1},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"15:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":55370},{\"transactionDate\":\"12-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":98707.5},{\"transactionDate\":\"12-03-25\",\"postingDate\":\"16:02\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":15233},{\"transactionDate\":\"13-03-25\",\"postingDate\":\"11:15\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":98.71},{\"transactionDate\":\"14-03-25\",\"postingDate\":\"21:03\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":40212},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":48688},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":20007},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":86628},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108912},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":14720},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":120000},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":26388},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":52256},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":12582},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":6150},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:27\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:27\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":12.58},{\"transactionDate\":\"18-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":26.39},{\"transactionDate\":\"18-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108.91}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3085},\"process_ms\":18966}', '2025-06-05 09:12:47'),
(16, 'Screenshot_20250605_162753_Gallery.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดรายการ', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดรายการ\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"06-01-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":771957.79},{\"transactionDate\":\"07-01-25\",\"postingDate\":\"11:35\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2249},{\"transactionDate\":\"07-01-25\",\"postingDate\":\"13:57\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2621},{\"transactionDate\":\"07-01-25\",\"postingDate\":\"14:57\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2500},{\"transactionDate\":\"08-01-25\",\"postingDate\":\"08:49\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4370},{\"transactionDate\":\"08-01-25\",\"postingDate\":\"11:05\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1155.02},{\"transactionDate\":\"08-01-25\",\"postingDate\":\"11:30\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2285},{\"transactionDate\":\"08-01-25\",\"postingDate\":\"13:28\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":190.01},{\"transactionDate\":\"08-01-25\",\"postingDate\":\"13:53\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10956},{\"transactionDate\":\"08-01-25\",\"postingDate\":\"18:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-600},{\"transactionDate\":\"09-01-25\",\"postingDate\":\"10:37\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":20000.44},{\"transactionDate\":\"09-01-25\",\"postingDate\":\"14:41\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1020},{\"transactionDate\":\"09-01-25\",\"postingDate\":\"14:45\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":409.25},{\"transactionDate\":\"09-01-25\",\"postingDate\":\"16:06\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-131040},{\"transactionDate\":\"10-01-25\",\"postingDate\":\"12:29\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2700},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"11:10\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":837},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"14:49\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":8615.48},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:42\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5900},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:42\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5450},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:43\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5250},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:43\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4950},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:44\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3750},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:44\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4450},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:44\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4850},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:45\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5150},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:45\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4450},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:46\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3550},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:46\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4750},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:46\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4750},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:47\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4050},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:47\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4350},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:48\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4150},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:48\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2170},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:48\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2850},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:49\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3150},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:49\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3000},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"16:50\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2700}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3343},\"process_ms\":23895}', '2025-06-05 09:28:49'),
(17, 'Screenshot_20250605_163646_Gallery.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'รายการเดินบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการเดินบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"11-01-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":611313.99},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"11-01-25\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2500},{\"transactionDate\":\"11-01-25\",\"postingDate\":\"11-01-25\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2000},{\"transactionDate\":\"13-01-25\",\"postingDate\":\"13-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":7700},{\"transactionDate\":\"13-01-25\",\"postingDate\":\"13-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":3600},{\"transactionDate\":\"13-01-25\",\"postingDate\":\"13-01-25\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-70000},{\"transactionDate\":\"13-01-25\",\"postingDate\":\"13-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":5000},{\"transactionDate\":\"14-01-25\",\"postingDate\":\"14-01-25\",\"description\":\"รับโอนเงินข้ามเขต\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":54577.39},{\"transactionDate\":\"14-01-25\",\"postingDate\":\"14-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2736},{\"transactionDate\":\"14-01-25\",\"postingDate\":\"14-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":35970},{\"transactionDate\":\"14-01-25\",\"postingDate\":\"14-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":41054},{\"transactionDate\":\"14-01-25\",\"postingDate\":\"14-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":21100.4},{\"transactionDate\":\"14-01-25\",\"postingDate\":\"14-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2425.5},{\"transactionDate\":\"14-01-25\",\"postingDate\":\"14-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":59434.11},{\"transactionDate\":\"15-01-25\",\"postingDate\":\"15-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":3600.08},{\"transactionDate\":\"15-01-25\",\"postingDate\":\"15-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":95},{\"transactionDate\":\"15-01-25\",\"postingDate\":\"15-01-25\",\"description\":\"ชำระเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2398.6},{\"transactionDate\":\"15-01-25\",\"postingDate\":\"15-01-25\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-41644},{\"transactionDate\":\"15-01-25\",\"postingDate\":\"15-01-25\",\"description\":\"ชำระเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1000},{\"transactionDate\":\"15-01-25\",\"postingDate\":\"15-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":19560},{\"transactionDate\":\"15-01-25\",\"postingDate\":\"15-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":3814},{\"transactionDate\":\"15-01-25\",\"postingDate\":\"15-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":3320},{\"transactionDate\":\"15-01-25\",\"postingDate\":\"15-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":3087.5},{\"transactionDate\":\"16-01-25\",\"postingDate\":\"16-01-25\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-139636},{\"transactionDate\":\"16-01-25\",\"postingDate\":\"16-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1282.5},{\"transactionDate\":\"16-01-25\",\"postingDate\":\"16-01-25\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-12750},{\"transactionDate\":\"17-01-25\",\"postingDate\":\"17-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":110},{\"transactionDate\":\"17-01-25\",\"postingDate\":\"17-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":21666},{\"transactionDate\":\"18-01-25\",\"postingDate\":\"18-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":24860},{\"transactionDate\":\"18-01-25\",\"postingDate\":\"18-01-25\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-28873},{\"transactionDate\":\"18-01-25\",\"postingDate\":\"18-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":11000},{\"transactionDate\":\"18-01-25\",\"postingDate\":\"18-01-25\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10000},{\"transactionDate\":\"18-01-25\",\"postingDate\":\"18-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":13263.99},{\"transactionDate\":\"18-01-25\",\"postingDate\":\"18-01-25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":5430},{\"transactionDate\":\"18-01-25\",\"postingDate\":\"18-01-25\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3461}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3276},\"process_ms\":23689}', '2025-06-05 09:37:22'),
(18, 'Screenshot_20250605_164519_Gallery.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดรายการ', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดรายการ\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":641737.86},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":59426.39},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":11100},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5450},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5250},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4950},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3750},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4450},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4850},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5150},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4450},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2450},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1000},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4750},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3800},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4050},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4350},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4150},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3100},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2850},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3150},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3000},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2100},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2900},{\"transactionDate\":\"18-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2000},{\"transactionDate\":\"20-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":409.28},{\"transactionDate\":\"20-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":542},{\"transactionDate\":\"21-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":684},{\"transactionDate\":\"21-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":14500.32},{\"transactionDate\":\"21-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":44074},{\"transactionDate\":\"21-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":16843},{\"transactionDate\":\"21-01-25\",\"postingDate\":null,\"description\":\"ชำระเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-199766},{\"transactionDate\":\"21-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-29120},{\"transactionDate\":\"22-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":6400},{\"transactionDate\":\"22-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":6330},{\"transactionDate\":\"22-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-17072},{\"transactionDate\":\"22-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":976}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3317},\"process_ms\":23002}', '2025-06-05 09:45:53');
INSERT INTO `ocr_credit_docs` (`id`, `filename`, `card_holder_name`, `card_number`, `bank_name`, `bank_address`, `bank_tax_id`, `bank_phone`, `statement_type`, `statement_date`, `due_date`, `closing_date`, `credit_limit`, `new_balance_payment`, `minimum_payment_due`, `interest_rate`, `payment_account_no`, `previous_balance`, `this_period_balance`, `total_payments`, `total_interest_charges`, `reward_points`, `reward_earned`, `reward_bonus`, `reward_redeemed`, `reward_outstanding`, `barcode_no`, `jsonraw`, `created_at`) VALUES
(19, 'Screenshot_20250605_165654_Gallery.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดรายการ', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดรายการ\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"22-01-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":475114.85},{\"transactionDate\":\"22-01-25\",\"postingDate\":\"16:06\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-173251},{\"transactionDate\":\"23-01-25\",\"postingDate\":\"10:20\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":11526},{\"transactionDate\":\"23-01-25\",\"postingDate\":\"15:32\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":566},{\"transactionDate\":\"23-01-25\",\"postingDate\":\"17:19\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":26040},{\"transactionDate\":\"23-01-25\",\"postingDate\":\"17:19\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-26.04},{\"transactionDate\":\"24-01-25\",\"postingDate\":\"09:21\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":11000},{\"transactionDate\":\"24-01-25\",\"postingDate\":\"10:41\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2895},{\"transactionDate\":\"24-01-25\",\"postingDate\":\"10:41\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1000},{\"transactionDate\":\"24-01-25\",\"postingDate\":\"10:51\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":290},{\"transactionDate\":\"24-01-25\",\"postingDate\":\"11:18\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":9576.97},{\"transactionDate\":\"24-01-25\",\"postingDate\":\"11:44\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-263062},{\"transactionDate\":\"24-01-25\",\"postingDate\":\"14:33\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":950000},{\"transactionDate\":\"24-01-25\",\"postingDate\":\"15:18\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-360162},{\"transactionDate\":\"24-01-25\",\"postingDate\":\"15:22\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-16760},{\"transactionDate\":\"24-01-25\",\"postingDate\":\"16:55\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-55196},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"11:45\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-30618},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"13:44\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-56175},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:16\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-32604},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:33\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5910},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:33\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4160},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:34\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-5452},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:34\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3200},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:34\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4450},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:35\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2843},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:36\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4080},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:36\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4450},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:38\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2244},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:38\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1795},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:39\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3210},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:39\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3552},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:40\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-4350},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:40\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3466},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:40\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2920},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:41\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2280},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:41\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2769}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3266},\"process_ms\":22897}', '2025-06-05 09:58:27'),
(20, 'à¸ à¸²à¸à¸à¹à¸²à¸¢à¸«à¸à¹à¸²à¸à¸­ 2568-06-05 à¹à¸§à¸¥à¸² 16.04.14.png', NULL, NULL, NULL, NULL, NULL, NULL, 'รายการเดินบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการเดินบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"10-03-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":528040.63},{\"transactionDate\":\"10-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108100},{\"transactionDate\":\"10-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4320},{\"transactionDate\":\"10-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4200},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":29.59},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108.1},{\"transactionDate\":\"11-03-25\",\"postingDate\":\"15:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":55370},{\"transactionDate\":\"12-03-25\",\"postingDate\":\"11:44\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":98707.5},{\"transactionDate\":\"12-03-25\",\"postingDate\":\"16:02\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":15233},{\"transactionDate\":\"13-03-25\",\"postingDate\":\"11:15\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":98.71},{\"transactionDate\":\"14-03-25\",\"postingDate\":\"21:03\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":40212},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":48688},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":20007},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":86628},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108912},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":14720},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":120000},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"11:35\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":26388},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":52256},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":12582},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:26\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":6150},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:27\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10},{\"transactionDate\":\"17-03-25\",\"postingDate\":\"12:27\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":12.58},{\"transactionDate\":\"18-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":26.39},{\"transactionDate\":\"18-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":108.91}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3085},\"process_ms\":18966}', '2025-06-05 10:05:24'),
(21, 'Screenshot_20250605_171532_Gallery.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดรายการ', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดรายการ\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"25-01-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":431233.78},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:41\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3000},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:42\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2700},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:42\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2500},{\"transactionDate\":\"25-01-25\",\"postingDate\":\"16:42\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-2000},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"08:45\",\"description\":\"ชำระเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-413852},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"10:40\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":370},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"11:27\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":9897.5},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"11:43\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":79005},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"11:43\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":7464},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"12:52\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":9218},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"14:47\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-8951},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"15:06\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1070},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:37\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:37\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:37\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:37\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:38\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:38\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:38\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:38\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:39\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:39\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:39\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:40\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:40\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:40\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:41\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:41\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:41\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"16:42\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-500},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"17:12\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":9603.81},{\"transactionDate\":\"27-01-25\",\"postingDate\":\"18:45\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":14487.5},{\"transactionDate\":\"28-01-25\",\"postingDate\":\"11:26\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-79.01},{\"transactionDate\":\"28-01-25\",\"postingDate\":\"11:56\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2115.05}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3185},\"process_ms\":22920}', '2025-06-05 10:16:12'),
(22, 'Screenshot_20250605_172714_Gallery.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดรายการบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดรายการบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"28-01-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":121882.63},{\"transactionDate\":\"29-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":19754.53},{\"transactionDate\":\"29-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":53737.33},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":40000},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":14491},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-3691},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":7189},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":13970},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":14350},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":5000},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":185972},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4144},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":139627},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":7617},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":7206.45},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":13230},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":16068},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-16.07},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-13.23},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":268438.01},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1979.5},{\"transactionDate\":\"30-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-58542},{\"transactionDate\":\"31-01-25\",\"postingDate\":null,\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1850},{\"transactionDate\":\"31-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":485},{\"transactionDate\":\"31-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":31874},{\"transactionDate\":\"31-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":556.4},{\"transactionDate\":\"31-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":865},{\"transactionDate\":\"31-01-25\",\"postingDate\":null,\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"31-01-25\",\"postingDate\":null,\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-13.97},{\"transactionDate\":\"31-01-25\",\"postingDate\":null,\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-185.97}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":3181},\"process_ms\":21723}', '2025-06-05 10:27:44'),
(23, 'Screenshot_20250605_173453_Gallery.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"31-01-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":900145.61},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"11:18\",\"description\":\"ค่าธรรมเนียม Cheque Collection Fee BBL 0583 เช็คเลขที่ 00219672\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"11:18\",\"description\":\"ค่าธรรมเนียม Cheque Collection Fee TTB 0359 เช็คเลขที่ 88021891\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-139.63},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"11:18\",\"description\":\"ค่าธรรมเนียม Cheque Collection Fee TTB 0732 เช็คเลขที่ 88006643\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-14.35},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"11:18\",\"description\":\"ค่าธรรมเนียม Cheque Collection Fee BBL 0402 เช็คเลขที่ 00545674\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"11:18\",\"description\":\"ค่าธรรมเนียม Cheque Collection Fee BAY 0356 เช็คเลขที่ 55438434\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"14:38\",\"description\":\"รับโอนเงิน จาก SCB X6068 บริษัท พัทยากลาง อ++ รหัสอ้างอิง K0736570\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":13054},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"15:12\",\"description\":\"รับโอนเงินข้ามเขต\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":22871},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"16:42\",\"description\":\"รับโอนเงิน จาก: SCB X5835 ร้าน ลืมกิมเส็ง Tes\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":56443},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"16:52\",\"description\":\"โอนเงิน โอนไป X9183 น.ส. ธันยพัฒน์ เอก++\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-15400}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":1106},\"process_ms\":11125}', '2025-06-05 10:35:16'),
(24, 'à¸ à¸²à¸à¸à¹à¸²à¸¢à¸«à¸à¹à¸²à¸à¸­ 2568-06-05 à¹à¸§à¸¥à¸² 17.50.09.png', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"18-03-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1239209.94},{\"transactionDate\":\"18-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-120},{\"transactionDate\":\"18-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-48.69},{\"transactionDate\":\"18-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-20.01},{\"transactionDate\":\"18-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-14.72},{\"transactionDate\":\"18-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-86.63},{\"transactionDate\":\"19-03-25\",\"postingDate\":\"11:33\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":130348.23},{\"transactionDate\":\"19-03-25\",\"postingDate\":\"15:52\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-36915},{\"transactionDate\":\"20-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-130.35},{\"transactionDate\":\"20-03-25\",\"postingDate\":\"11:33\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":42553},{\"transactionDate\":\"20-03-25\",\"postingDate\":\"11:33\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":82021},{\"transactionDate\":\"20-03-25\",\"postingDate\":\"11:33\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":120000},{\"transactionDate\":\"20-03-25\",\"postingDate\":\"11:33\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":79842},{\"transactionDate\":\"20-03-25\",\"postingDate\":\"11:33\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":18110},{\"transactionDate\":\"20-03-25\",\"postingDate\":\"12:00\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2200},{\"transactionDate\":\"20-03-25\",\"postingDate\":\"12:01\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"21-03-25\",\"postingDate\":\"11:15\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-42.55},{\"transactionDate\":\"21-03-25\",\"postingDate\":\"11:15\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-18.11},{\"transactionDate\":\"21-03-25\",\"postingDate\":\"11:15\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-79.84},{\"transactionDate\":\"21-03-25\",\"postingDate\":\"11:15\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-120},{\"transactionDate\":\"21-03-25\",\"postingDate\":\"15:49\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-65312},{\"transactionDate\":\"24-03-25\",\"postingDate\":\"11:46\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":11180},{\"transactionDate\":\"24-03-25\",\"postingDate\":\"16:56\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":53063},{\"transactionDate\":\"24-03-25\",\"postingDate\":\"16:56\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2900},{\"transactionDate\":\"24-03-25\",\"postingDate\":\"16:56\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":6916.48},{\"transactionDate\":\"24-03-25\",\"postingDate\":\"21:04\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-159886}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":2982},\"process_ms\":19025}', '2025-06-05 10:51:09'),
(25, 'IMG_9537.jpeg', NULL, NULL, NULL, NULL, NULL, NULL, 'รายการค่าธรรมเนียมการรับเช็ค', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการค่าธรรมเนียมการรับเช็ค\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":null,\"postingDate\":null,\"description\":\"ISBT 0106\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1483312},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"GSB 1056\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":23082640},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"KTB 0247\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10158916},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"KTB 0247\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10158915},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"SCB 0504\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":264203},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"UOBT 0011\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10168556},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"UOBT 0011\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10421303},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"GSB 0507\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":22510810},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"TTB 0345\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":88010359},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"ISBT 0106\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1483313},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"TTB 0781\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":88000834},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"SCB 0607\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":581609},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"KBANK 0143\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":34920412},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"KBANK 0143\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":34920412},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"GSB 0507\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":22510810},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"SCB 0607\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":581609},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"TTB 0781\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":88000834},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"ISBT 0106\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1483313},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"BAY 0314\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":56030451},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"SCB 0850\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":16218426},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"CIMBT 0009\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10004755},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"KTB 0916\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":10250935}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":987},\"process_ms\":15885}', '2025-06-05 10:54:07'),
(26, 'à¸ à¸²à¸à¸à¹à¸²à¸¢à¸«à¸à¹à¸²à¸à¸­ 2568-06-05 à¹à¸§à¸¥à¸² 18.02.55.png', NULL, NULL, NULL, NULL, NULL, NULL, 'รายการเดินบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการเดินบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"24-03-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1525539.75},{\"transactionDate\":\"25-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-11.18},{\"transactionDate\":\"25-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"25-03-25\",\"postingDate\":\"11:17\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"25-03-25\",\"postingDate\":\"11:43\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":2270},{\"transactionDate\":\"25-03-25\",\"postingDate\":\"11:43\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":85157},{\"transactionDate\":\"25-03-25\",\"postingDate\":\"17:25\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":27024.23},{\"transactionDate\":\"25-03-25\",\"postingDate\":\"21:05\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-96470},{\"transactionDate\":\"26-03-25\",\"postingDate\":\"11:15\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-85.16},{\"transactionDate\":\"26-03-25\",\"postingDate\":\"11:15\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"26-03-25\",\"postingDate\":\"21:03\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-55740},{\"transactionDate\":\"27-03-25\",\"postingDate\":\"15:46\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":38987},{\"transactionDate\":\"27-03-25\",\"postingDate\":\"15:46\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":54619},{\"transactionDate\":\"27-03-25\",\"postingDate\":\"15:46\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":6335},{\"transactionDate\":\"27-03-25\",\"postingDate\":\"15:57\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":50000},{\"transactionDate\":\"27-03-25\",\"postingDate\":\"15:57\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":58529.23},{\"transactionDate\":\"27-03-25\",\"postingDate\":\"15:58\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-50},{\"transactionDate\":\"27-03-25\",\"postingDate\":\"15:58\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-58.53},{\"transactionDate\":\"27-03-25\",\"postingDate\":\"16:21\",\"description\":\"หักบัญชีด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-16252},{\"transactionDate\":\"28-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"28-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-38.99},{\"transactionDate\":\"28-03-25\",\"postingDate\":\"11:16\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-54.62},{\"transactionDate\":\"28-03-25\",\"postingDate\":\"11:43\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":30553},{\"transactionDate\":\"28-03-25\",\"postingDate\":\"12:06\",\"description\":\"ฝากด้วยเช็ค\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":41898},{\"transactionDate\":\"28-03-25\",\"postingDate\":\"12:06\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-41.9}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":2924},\"process_ms\":17843}', '2025-06-05 11:04:35'),
(27, 'Screenshot_20250605_191020_Gallery.jpg', NULL, NULL, NULL, NULL, NULL, NULL, 'ใบแจ้งยอดรายการบัญชี', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1749088.32', '657097.01', NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบแจ้งยอดรายการบัญชี\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":null,\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"01-01-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1749088.32},{\"transactionDate\":\"10-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1140},{\"transactionDate\":\"12-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":81664.81},{\"transactionDate\":\"15-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงินข้ามเขต\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":49940},{\"transactionDate\":\"17-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":62176.9},{\"transactionDate\":\"17-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงินข้ามเขต\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4808.28},{\"transactionDate\":\"21-01-25\",\"postingDate\":null,\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":4115.66},{\"transactionDate\":\"22-01-25\",\"postingDate\":null,\"description\":\"หักเงินธุรกรรม ตปท.\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-1295836.96}],\"payments_adjustment_others\":[],\"previousBalance\":1749088.32,\"thisPeriodBalance\":657097.01,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":781},\"process_ms\":9356}', '2025-06-05 12:10:33'),
(28, 'Screenshot_20250605_191107_Gallery.jpg', 'บจก. บางกอกโลหะกิจเครื่องเหล็กเครื่องมือ', NULL, 'ธนาคารกสิกรไทย', NULL, NULL, NULL, 'รายการเดินบัญชีเงินฝากออมทรัพย์ (มีรายละเอียด)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"รายการเดินบัญชีเงินฝากออมทรัพย์ (มีรายละเอียด)\",\"statementDate\":null,\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":\"บจก. บางกอกโลหะกิจเครื่องเหล็กเครื่องมือ\",\"bankName\":\"ธนาคารกสิกรไทย\",\"bankAddress\":null,\"bankTaxID\":null,\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":\"31-01-25\",\"postingDate\":null,\"description\":\"ยอดยกมา\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":900145.61},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"11:18\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"11:18\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-139.63},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"11:18\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-14.35},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"11:18\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"11:18\",\"description\":\"ค่าธรรมเนียม\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-10},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"14:38\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":13054},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"15:12\",\"description\":\"รับโอนเงินข้ามเขต\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":22871},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"16:42\",\"description\":\"รับโอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":56443},{\"transactionDate\":\"31-01-25\",\"postingDate\":\"16:52\",\"description\":\"โอนเงิน\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":-15400}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{}},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":1671},\"process_ms\":10179}', '2025-06-05 12:11:23');
INSERT INTO `ocr_credit_docs` (`id`, `filename`, `card_holder_name`, `card_number`, `bank_name`, `bank_address`, `bank_tax_id`, `bank_phone`, `statement_type`, `statement_date`, `due_date`, `closing_date`, `credit_limit`, `new_balance_payment`, `minimum_payment_due`, `interest_rate`, `payment_account_no`, `previous_balance`, `this_period_balance`, `total_payments`, `total_interest_charges`, `reward_points`, `reward_earned`, `reward_bonus`, `reward_redeemed`, `reward_outstanding`, `barcode_no`, `jsonraw`, `created_at`) VALUES
(29, '149069.jpg', NULL, NULL, 'ธนาคารไทยพาณิชย์ จำกัด (มหาชน)', '9 ถนนรัชดาภิเษก แขวงจตุจักร เขตจตุจักร กรุงเทพฯ 10900', '0107536000102', NULL, 'ใบนำฝากเงิน/ใบสรุปยอดขายบัตรเครดิต/ใบกำกับภาษี/ใบเสร็จรับเงิน', '2025-05-31', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0, 0, 0, 0, NULL, '{\"message\":\"success\",\"raw\":{},\"processed\":{\"statementType\":\"ใบนำฝากเงิน/ใบสรุปยอดขายบัตรเครดิต/ใบกำกับภาษี/ใบเสร็จรับเงิน\",\"statementDate\":\"31/05/2025\",\"dueDate\":null,\"cardNumber\":null,\"cardHolderName\":null,\"bankName\":\"ธนาคารไทยพาณิชย์ จำกัด (มหาชน)\",\"bankAddress\":\"9 ถนนรัชดาภิเษก แขวงจตุจักร เขตจตุจักร กรุงเทพฯ 10900\",\"bankTaxID\":\"0107536000102\",\"bankPhone\":null,\"bankFax\":null,\"creditLimit\":null,\"closingDate\":null,\"newBalancePayment\":null,\"minimumPaymentDue\":null,\"interestRate\":null,\"paymentByDebitAccountNo\":null,\"transactions\":[{\"transactionDate\":null,\"postingDate\":null,\"description\":\"AMEX\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"JCB\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"JCB-AFF\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"JCB-AFF-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"JCB-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"LCS-MCA\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"LCS-VSA\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"LCS-VSA-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"MCA\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"MCA-AFF\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"MCA-AFF-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"MCA-DCC\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"MCA-DCC-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"MCA-INT\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"MCA-INT-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":775},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"MCA-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1509},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"MCA-SCB-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"MCE\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"QR-JCB\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"QR-MCA\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"QR-UPI\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"QR-VSA\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"THSTD-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"TPN\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"UP\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"VSA\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"VSA-AFF\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"VSA-AFF-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"VSA-DCC\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"VSA-DCC-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"VSA-INT\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"VSA-INT-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"VSA-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":11132},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"VSA-SCB-P\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":1016},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"VSCCCO\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0},{\"transactionDate\":null,\"postingDate\":null,\"description\":\"VSPPCO\",\"foreignAmount\":null,\"foreignCurrencyCode\":null,\"amountTHB\":0}],\"payments_adjustment_others\":[],\"previousBalance\":null,\"thisPeriodBalance\":null,\"totalPayments\":null,\"totalInterestCharges\":null,\"reward\":{\"rewardAccumulatedPoints\":null,\"rewardPointsEarned\":null,\"bonusPointsEarned\":null,\"pointsAdjustedThisMonth\":null,\"pointsRedeemed\":null,\"pointsOutstanding\":null},\"paymentBarcodeNo\":null},\"template\":\"creditcard-statement\",\"iapp\":{\"page\":1,\"char\":2753},\"process_ms\":22913}', '2025-06-18 04:47:22');

-- --------------------------------------------------------

--
-- Table structure for table `ocr_credit_payments`
--

CREATE TABLE `ocr_credit_payments` (
  `id` int(11) NOT NULL,
  `credit_doc_id` int(11) DEFAULT NULL,
  `transaction_date` varchar(10) DEFAULT NULL,
  `posting_date` varchar(10) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `foreign_amount` decimal(12,2) DEFAULT NULL,
  `foreign_currency_code` varchar(10) DEFAULT NULL,
  `amount_thb` decimal(12,2) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------------

--
-- Table structure for table `ocr_credit_transactions`
--

CREATE TABLE `ocr_credit_transactions` (
  `id` int(11) NOT NULL,
  `credit_doc_id` int(11) DEFAULT NULL,
  `transaction_date` varchar(10) DEFAULT NULL,
  `posting_date` varchar(10) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `foreign_amount` decimal(12,2) DEFAULT NULL,
  `foreign_currency_code` varchar(10) DEFAULT NULL,
  `amount_thb` decimal(12,2) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `ocr_credit_transactions`
--

INSERT INTO `ocr_credit_transactions` (`id`, `credit_doc_id`, `transaction_date`, `posting_date`, `description`, `foreign_amount`, `foreign_currency_code`, `amount_thb`) VALUES
(1, 1, '22-01-24', NULL, 'Beginning Balance', NULL, NULL, '780128.02'),
(2, 1, '22-01-24', '19:07', 'Transfer Withdrawal', NULL, NULL, '-14373.00'),
(3, 1, '25-01-24', '16:48', 'Trade Finance Transfer', NULL, NULL, '-35850.00'),
(4, 1, '25-01-24', '17:25', 'Transfer Withdrawal', NULL, NULL, '-3600.00'),
(5, 1, '26-01-24', '16:59', 'Transfer Withdrawal', NULL, NULL, '-1227.00'),
(6, 1, '26-01-24', '19:08', 'Transfer Withdrawal', NULL, NULL, '-11730.00'),
(7, 1, '27-01-24', '11:15', 'Transfer Withdrawal', NULL, NULL, '-3000.00'),
(8, 1, '29-01-24', '14:12', 'Transfer Withdrawal', NULL, NULL, '-9900.00'),
(9, 1, '29-01-24', '19:35', 'Transfer Deposit', NULL, NULL, '41198.94'),
(10, 1, '29-01-24', '21:07', 'Transfer Deposit', NULL, NULL, '34183.39'),
(11, 1, '29-01-24', '22:22', 'Transfer Withdrawal', NULL, NULL, '-10290.00'),
(12, 1, '29-01-24', '22:23', 'Transfer Withdrawal', NULL, NULL, '-8900.00'),
(13, 1, '31-01-24', '15:28', 'Transfer Withdrawal', NULL, NULL, '-20599.47'),
(14, 1, '31-01-24', '15:38', 'Transfer Withdrawal', NULL, NULL, '-17091.70'),
(15, 1, '31-01-24', '16:11', 'Transfer Withdrawal', NULL, NULL, '-13300.00'),
(16, 1, '31-01-24', '16:11', 'Transfer Withdrawal', NULL, NULL, '-11875.00'),
(17, 1, '31-01-24', '16:17', 'Transfer Withdrawal', NULL, NULL, '-15200.00'),
(18, 1, '31-01-24', '16:19', 'Transfer Withdrawal', NULL, NULL, '-12350.00'),
(19, 2, '01-02-24', NULL, 'ยอดยกมา', NULL, NULL, NULL),
(20, 2, '02-02-24', NULL, 'โอนเงิน', NULL, NULL, '8000.00'),
(21, 2, '02-02-24', NULL, 'โอนเงิน', NULL, NULL, '19136.00'),
(22, 2, '02-02-24', NULL, 'โอนเงิน', NULL, NULL, '1213.00'),
(23, 2, '03-02-24', NULL, 'รับโอนเงิน', NULL, NULL, '68477.92'),
(24, 2, '03-02-24', NULL, 'โอนเงิน', NULL, NULL, '5500.00'),
(25, 2, '05-02-24', NULL, 'โอนเงิน', NULL, NULL, '34238.96'),
(26, 2, '05-02-24', NULL, 'โอนเงิน', NULL, NULL, '21480.00'),
(27, 2, '05-02-24', NULL, 'โอนเงิน', NULL, NULL, '1000.00'),
(28, 2, '05-02-24', NULL, 'ค่าธรรมเนียม', NULL, NULL, '400.00'),
(29, 2, '06-02-24', NULL, 'โอนเงิน', NULL, NULL, '2000.00'),
(30, 2, '07-02-24', NULL, 'รับโอนเงิน', NULL, NULL, '348.96'),
(31, 2, '07-02-24', NULL, 'โอนเงิน', NULL, NULL, '2101.00'),
(32, 2, '10-02-24', NULL, 'โอนเงิน', NULL, NULL, '4178.00'),
(33, 2, '10-02-24', NULL, 'โอนเงิน', NULL, NULL, '5083.56'),
(34, 2, '12-02-24', NULL, 'โอนเงิน', NULL, NULL, '12222.00'),
(35, 2, '12-02-24', NULL, 'โอนเงิน', NULL, NULL, '7680.00'),
(36, 2, '14-02-24', NULL, 'โอนเงิน', NULL, NULL, '3500.00'),
(37, 2, '16-02-24', NULL, 'โอนเงิน', NULL, NULL, '50000.00'),
(38, 2, '16-02-24', NULL, 'โอนเงิน', NULL, NULL, '5595.00'),
(39, 2, '16-02-24', NULL, 'หักเงินธุรกรรม ตปท.', NULL, NULL, '253000.00'),
(40, 2, '20-02-24', NULL, 'โอนเงิน', NULL, NULL, '8000.00'),
(41, 2, '20-02-24', NULL, 'โอนเงิน', NULL, NULL, '11437.00'),
(42, 2, '20-02-24', NULL, 'โอนเงิน', NULL, NULL, '2675.00'),
(43, 2, '20-02-24', NULL, 'โอนเงิน', NULL, NULL, '2600.00'),
(44, 2, '20-02-24', NULL, 'โอนเงิน', NULL, NULL, '492.78'),
(45, 2, '20-02-24', NULL, 'โอนเงิน', NULL, NULL, '15680.00'),
(46, 2, '21-02-24', NULL, 'โอนเงิน', NULL, NULL, '1500.00'),
(47, 2, '22-02-24', NULL, 'โอนเงิน', NULL, NULL, '77220.00'),
(48, 2, '24-02-24', NULL, 'โอนเงิน', NULL, NULL, '3100.00'),
(49, 2, '24-02-24', NULL, 'โอนเงิน', NULL, NULL, '1000.00'),
(50, 2, '28-02-24', NULL, 'โอนเงิน', NULL, NULL, '3500.00'),
(51, 2, '28-02-24', NULL, 'โอนเงิน', NULL, NULL, '40000.00'),
(52, 2, '28-02-24', NULL, 'รับโอนเงิน', NULL, NULL, '33446.02'),
(53, 2, '29-02-24', NULL, 'โอนเงิน', NULL, NULL, '10000.00'),
(54, 3, '01-02-24', NULL, 'ยอดยกมา', NULL, NULL, '666224.18'),
(55, 3, '02-02-24', '02-02-24', 'โอนเงิน', NULL, NULL, '-8000.00'),
(56, 3, '02-02-24', '02-02-24', 'โอนเงิน', NULL, NULL, '-19136.00'),
(57, 3, '02-02-24', '02-02-24', 'โอนเงิน', NULL, NULL, '-1213.00'),
(58, 3, '03-02-24', '03-02-24', 'รับโอนเงิน', NULL, NULL, '68477.92'),
(59, 3, '03-02-24', '03-02-24', 'โอนเงิน', NULL, NULL, '-5500.00'),
(60, 3, '05-02-24', '05-02-24', 'โอนเงิน', NULL, NULL, '-34238.96'),
(61, 3, '05-02-24', '05-02-24', 'โอนเงิน', NULL, NULL, '-21480.00'),
(62, 3, '05-02-24', '05-02-24', 'โอนเงิน', NULL, NULL, '-1000.00'),
(63, 3, '06-02-24', '06-02-24', 'ค่าธรรมเนียม', NULL, NULL, '-400.00'),
(64, 3, '06-02-24', '06-02-24', 'โอนเงิน', NULL, NULL, '-2000.00'),
(65, 3, '07-02-24', '07-02-24', 'รับโอนเงิน', NULL, NULL, '348.96'),
(66, 3, '07-02-24', '07-02-24', 'โอนเงิน', NULL, NULL, '-2101.00'),
(67, 3, '10-02-24', '10-02-24', 'โอนเงิน', NULL, NULL, '-4178.00'),
(68, 3, '10-02-24', '10-02-24', 'โอนเงิน', NULL, NULL, '-5083.56'),
(69, 3, '12-02-24', '12-02-24', 'โอนเงิน', NULL, NULL, '-12222.00'),
(70, 3, '12-02-24', '12-02-24', 'โอนเงิน', NULL, NULL, '-7680.00'),
(71, 3, '14-02-24', '14-02-24', 'โอนเงิน', NULL, NULL, '-3500.00'),
(72, 3, '16-02-24', '16-02-24', 'โอนเงิน', NULL, NULL, '-50000.00'),
(73, 3, '16-02-24', '16-02-24', 'โอนเงิน', NULL, NULL, '-5595.00'),
(74, 3, '16-02-24', '16-02-24', 'หักเงินธุรกรรม ตปท.', NULL, NULL, '-253000.00'),
(75, 3, '20-02-24', '20-02-24', 'โอนเงิน', NULL, NULL, '-8000.00'),
(76, 3, '20-02-24', '20-02-24', 'โอนเงิน', NULL, NULL, '-11437.00'),
(77, 3, '20-02-24', '20-02-24', 'โอนเงิน', NULL, NULL, '-2675.00'),
(78, 3, '20-02-24', '20-02-24', 'โอนเงิน', NULL, NULL, '-2600.00'),
(79, 3, '20-02-24', '20-02-24', 'โอนเงิน', NULL, NULL, '-492.78'),
(80, 3, '20-02-24', '20-02-24', 'โอนเงิน', NULL, NULL, '-15680.00'),
(81, 3, '21-02-24', '21-02-24', 'โอนเงิน', NULL, NULL, '-1500.00'),
(82, 3, '22-02-24', '22-02-24', 'โอนเงิน', NULL, NULL, '-77220.00'),
(83, 3, '24-02-24', '24-02-24', 'โอนเงิน', NULL, NULL, '-3100.00'),
(84, 3, '24-02-24', '24-02-24', 'โอนเงิน', NULL, NULL, '-1000.00'),
(85, 3, '28-02-24', '28-02-24', 'โอนเงิน', NULL, NULL, '-3500.00'),
(86, 3, '28-02-24', '28-02-24', 'โอนเงิน', NULL, NULL, '-40000.00'),
(87, 3, '28-02-24', '28-02-24', 'รับโอนเงิน', NULL, NULL, '33446.02'),
(88, 3, '29-02-24', '29-02-24', 'โอนเงิน', NULL, NULL, '-10000.00'),
(89, 4, '01-03-24', NULL, 'Beginning Balance', NULL, NULL, '229900.95'),
(90, 4, '01-03-24', '14:40', 'Transter Withdrawal HS 2024-44', '16723.01', NULL, NULL),
(91, 4, '01-03-24', '14:49', 'Transter Withdrawal', '37188.09', NULL, NULL),
(92, 4, '01-03-24', '18:05', 'Transter Withdrawal', '52725.00', NULL, NULL),
(93, 4, '02-03-24', '09:47', 'Transfer Withdrawal', '8000.00', NULL, NULL),
(94, 4, '02-03-24', '14:40', 'Transfer Withdrawal', '5000.00', NULL, NULL),
(95, 4, '03-03-24', '14:34', 'Transfor Withdrawal', '94330.00', NULL, NULL),
(96, 4, '04-03-24', '15:04', 'Transfer Withdrawal', '6500.00', NULL, NULL),
(97, 4, '04-03-24', '15:29', 'Transfer Deposit', '100000.00', NULL, NULL),
(98, 4, '04-03-24', '15:37', 'Transter Withdrawal', '8500.00', NULL, NULL),
(99, 4, '05-03-24', '11:12', 'Transfer Deposit', '81553.98', NULL, NULL),
(100, 4, '05-03-24', '15:26', 'Transfer Withdrawal', '20000.00', NULL, NULL),
(101, 4, '05-03-24', '15:27', 'Transfer Withdrawal', '12000.00', NULL, NULL),
(102, 4, '06-03-24', '10:13', 'Transfer Deposit', '241.83', NULL, NULL),
(103, 4, '06-03-24', '16:53', 'Transfer Withdrawal', '1290.00', NULL, NULL),
(104, 4, '06-03-24', '21:11', 'Transfer Withdrawal', '4500.00', NULL, NULL),
(105, 4, '07-03-24', '17:03', 'Transler Withdrawal', '533.00', NULL, NULL),
(106, 4, '07-03-24', '17:04', 'Transler Withdrawal', '934.00', NULL, NULL),
(107, 4, '07-03-24', '17:06', 'Transfc: Withdrawal', '2086.00', NULL, NULL),
(108, 4, '08-03-24', '00:46', 'Transter Withdrawal', '81553.98', NULL, NULL),
(109, 4, '09-03-24', '08:57', 'Transfer Withdrawal', '2000.00', NULL, NULL),
(110, 4, '10-03-24', '11:07', 'Transfer Withdrawal', '5000.00', NULL, NULL),
(111, 4, '10-03-24', '11:09', 'Transfer Withdrawal', '2000.00', NULL, NULL),
(112, 4, '10-03-24', '12:19', 'Transfer Withdrawal', '13300.00', NULL, NULL),
(113, 4, '12-03-24', '01:01', 'Transfer Withdrawal', '11185.31', NULL, NULL),
(114, 4, '12-03-24', '10:37', 'Transfer Deposit', '100000.00', NULL, NULL),
(115, 4, '12-03-24', '10:40', 'Transfer Withdrawal', '70290.00', NULL, NULL),
(116, 4, '13-03-24', '17:36', 'Transfer Withdrawal', '12483.00', NULL, NULL),
(117, 4, '15-03-24', '13:36', 'Transfer Withdrawal', '1290.00', NULL, NULL),
(118, 4, '16-03-24', '12:29', 'Transler Wildrawal', '3500.00', NULL, NULL),
(119, 4, '19-03-24', '12:47', 'Transle Withdrawal', '8500.00', NULL, NULL),
(120, 4, '21-03-24', '15:17', 'Transte: Withdrawal', '12760.50', NULL, NULL),
(121, 4, '21-03-24', '16:02', 'Transfor Withdrawal', '8600.00', NULL, NULL),
(122, 4, '28-03-24', '20:46', 'Transfer Deposit', '50000.00', NULL, NULL),
(123, 4, '26-03-24', '21:03', 'Transfer Withdrawal', '9179.30', NULL, NULL),
(124, 4, '26-03-24', '21:05', 'Transle: Withdrawal', '2600.00', NULL, NULL),
(125, 5, '26-03-24', NULL, 'Beginning Balance', NULL, NULL, '42666.48'),
(126, 5, '26-03-24', '21:07', 'Transfer Withdrawal', NULL, NULL, '-5885.00'),
(127, 5, '26-03-24', '22:21', 'Transfer Withdrawal', NULL, NULL, '-6480.01'),
(128, 5, '29-03-24', '09:25', 'Transfer Deposit', NULL, NULL, '50000.00'),
(129, 5, '29-03-24', '09:38', 'Transfer Withdrawal', NULL, NULL, '-15200.00'),
(130, 5, '29-03-24', '09:38', 'Transfer Withdrawal', NULL, NULL, '-13300.00'),
(131, 5, '29-03-24', '09:39', 'Transfer Withdrawal', NULL, NULL, '-12350.00'),
(132, 5, '29-03-24', '09:40', 'Transfer Withdrawal', NULL, NULL, '-11875.00'),
(133, 5, '29-03-24', '13:31', 'Transfer Deposit', NULL, NULL, '7860.46'),
(134, 5, '29-03-24', '13:31', 'Transfer Deposit', NULL, NULL, '35309.29'),
(135, 5, '30-03-24', '10:45', 'Transfer Deposit', NULL, NULL, '11866.01'),
(136, 6, '01-04-24', '01-04-24', 'ยอดยกมา', NULL, NULL, NULL),
(137, 6, '01-04-24', '01-04-24', 'โอนเงิน', NULL, NULL, '70290.00'),
(138, 6, '02-04-24', '02-04-24', 'โอนเงิน', NULL, NULL, '8000.00'),
(139, 6, '02-04-24', '02-04-24', 'โอนเงิน', NULL, NULL, '1290.00'),
(140, 6, '04-04-24', '04-04-24', 'รับโอนเงิน', NULL, NULL, '154.78'),
(141, 6, '04-04-24', '04-04-24', 'รับโอนเงิน', NULL, NULL, '44651.12'),
(142, 6, '05-04-24', '05-04-24', 'โอนเงิน', NULL, NULL, '1732.00'),
(143, 6, '05-04-24', '05-04-24', 'โอนเงิน', NULL, NULL, '1668.00'),
(144, 6, '06-04-24', '06-04-24', 'โอนเงิน', NULL, NULL, '14485.00'),
(145, 6, '22-04-24', '22-04-24', 'โอนเงิน ตปท./ชำระLC', NULL, NULL, '500.00'),
(146, 6, '22-04-24', '22-04-24', 'รับโอนเงิน', NULL, NULL, '499918.80'),
(147, 6, '22-04-24', '22-04-24', 'โอนเงิน', NULL, NULL, '20246.00'),
(148, 6, '22-04-24', '22-04-24', 'โอนเงิน', NULL, NULL, '13500.00'),
(149, 6, '22-04-24', '22-04-24', 'โอนเงิน', NULL, NULL, '6500.00'),
(150, 6, '22-04-24', '22-04-24', 'โอนเงิน', NULL, NULL, '7779.73'),
(151, 6, '22-04-24', '22-04-24', 'โอนเงิน', NULL, NULL, '3745.00'),
(152, 6, '22-04-24', '22-04-24', 'โอนเงิน', NULL, NULL, '2600.00'),
(153, 6, '22-04-24', '22-04-24', 'โอนเงิน', NULL, NULL, '1750.00'),
(154, 6, '22-04-24', '22-04-24', 'โอนเงิน', NULL, NULL, '5933.01'),
(155, 6, '22-04-24', '22-04-24', 'โอนเงิน', NULL, NULL, '21584.88'),
(156, 6, '22-04-24', '22-04-24', 'โอนเงิน', NULL, NULL, '22325.56'),
(157, 6, '26-04-24', '26-04-24', 'โอนเงิน', NULL, NULL, '4500.00'),
(158, 6, '27-04-24', '27-04-24', 'โอนเงิน', NULL, NULL, '15785.00'),
(159, 6, '27-04-24', '27-04-24', 'โอนเงิน', NULL, NULL, '53472.50'),
(160, 6, '28-04-24', '28-04-24', 'โอนเงิน', NULL, NULL, '250000.00'),
(161, 6, '30-04-24', '30-04-24', 'รับโอนเงิน', NULL, NULL, '33737.49'),
(162, 6, '30-04-24', '30-04-24', 'โอนเงิน', NULL, NULL, '15200.00'),
(163, 6, '30-04-24', '30-04-24', 'โอนเงิน', NULL, NULL, '13300.00'),
(164, 6, '30-04-24', '30-04-24', 'โอนเงิน', NULL, NULL, '12350.00'),
(165, 6, '30-04-24', '30-04-24', 'โอนเงิน', NULL, NULL, '11875.00'),
(166, 7, '01-05-24', NULL, 'ยอดยกมา', NULL, NULL, '86662.74'),
(167, 7, '01-05-24', '01-05-24', 'รับโอนเงิน', NULL, NULL, '52395.55'),
(168, 7, '01-05-24', '01-05-24', 'โอนเงิน', NULL, NULL, '-3500.00'),
(169, 7, '02-05-24', '02-05-24', 'โอนเงิน', NULL, NULL, '-4000.00'),
(170, 7, '04-05-24', '04-05-24', 'รับโอนเงิน', NULL, NULL, '200000.00'),
(171, 7, '04-05-24', '04-05-24', 'โอนเงิน', NULL, NULL, '-133450.00'),
(172, 7, '04-05-24', '04-05-24', 'โอนเงิน', NULL, NULL, '-8500.00'),
(173, 7, '05-05-24', '05-05-24', 'โอนเงิน', NULL, NULL, '-8095.00'),
(174, 7, '05-05-24', '05-05-24', 'โอนเงิน', NULL, NULL, '-8000.00'),
(175, 7, '06-05-24', '06-05-24', 'รับโอนเงิน', NULL, NULL, '155.20'),
(176, 7, '07-05-24', '07-05-24', 'รับโอนเงิน', NULL, NULL, '98744.24'),
(177, 7, '09-05-24', '09-05-24', 'โอนเงิน', NULL, NULL, '-1000.00'),
(178, 7, '09-05-24', '09-05-24', 'โอนเงิน', NULL, NULL, '-10000.00'),
(179, 7, '09-05-24', '09-05-24', 'โอนเงิน', NULL, NULL, '-4000.00'),
(180, 7, '09-05-24', '09-05-24', 'โอนเงิน', NULL, NULL, '-5220.00'),
(181, 7, '09-05-24', '09-05-24', 'โอนเงิน', NULL, NULL, '-26197.78'),
(182, 7, '09-05-24', '09-05-24', 'โอนเงิน', NULL, NULL, '-16868.75'),
(183, 7, '09-05-24', '09-05-24', 'โอนเงิน', NULL, NULL, '-49372.12'),
(184, 7, '13-05-24', '13-05-24', 'โอนเงิน', NULL, NULL, '-8500.00'),
(185, 7, '13-05-24', '13-05-24', 'รับโอนเงิน', NULL, NULL, '100000.00'),
(186, 7, '13-05-24', '13-05-24', 'โอนเงิน', NULL, NULL, '-128010.00'),
(187, 7, '13-05-24', '13-05-24', 'รับโอนเงิน', NULL, NULL, '469.97'),
(188, 7, '14-05-24', '14-05-24', 'รับโอนเงิน', NULL, NULL, '1571.14'),
(189, 7, '16-05-24', '16-05-24', 'รับโอนเงิน', NULL, NULL, '3430.77'),
(190, 7, '16-05-24', '16-05-24', 'โอนเงิน', NULL, NULL, '-10486.00'),
(191, 7, '17-05-24', '17-05-24', 'โอนเงิน', NULL, NULL, '-4000.00'),
(192, 7, '17-05-24', '17-05-24', 'รับโอนเงิน', NULL, NULL, '12071.00'),
(193, 7, '17-05-24', '17-05-24', 'รับโอนเงิน', NULL, NULL, '2060.28'),
(194, 7, '19-05-24', '19-05-24', 'โอนเงิน', NULL, NULL, '-8500.00'),
(195, 7, '19-05-24', '19-05-24', 'โอนเงิน', NULL, NULL, '-50000.00'),
(196, 7, '19-05-24', '19-05-24', 'รับโอนเงิน', NULL, NULL, '200000.00'),
(197, 7, '19-05-24', '19-05-24', 'โอนเงิน', NULL, NULL, '-98940.00'),
(198, 7, '19-05-24', '19-05-24', 'โอนเงิน', NULL, NULL, '-8000.00'),
(199, 7, '19-05-24', '19-05-24', 'โอนเงิน', NULL, NULL, '-7534.78'),
(200, 7, '19-05-24', '19-05-24', 'โอนเงิน', NULL, NULL, '-2600.00'),
(201, 7, '19-05-24', '19-05-24', 'โอนเงิน', NULL, NULL, '-3640.00'),
(202, 8, '19-05-24', NULL, 'ยอดยกมา', NULL, NULL, '148546.46'),
(203, 8, '20-05-24', NULL, 'โอนเงิน', NULL, NULL, '-30000.00'),
(204, 8, '20-05-24', NULL, 'โอนเงิน', NULL, NULL, '-24000.00'),
(205, 8, '21-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '1004.04'),
(206, 8, '25-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '863.06'),
(207, 8, '25-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '1216.85'),
(208, 8, '25-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '80.00'),
(209, 8, '25-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '2513.59'),
(210, 8, '28-05-24', NULL, 'โอนเงิน', NULL, NULL, '-15000.00'),
(211, 8, '28-05-24', NULL, 'โอนเงิน', NULL, NULL, '-3305.00'),
(212, 8, '28-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '250000.00'),
(213, 8, '28-05-24', NULL, 'โอนเงิน', NULL, NULL, '-1700.00'),
(214, 8, '29-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '38556.25'),
(215, 8, '29-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '1621.96'),
(216, 8, '29-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '731.15'),
(217, 8, '29-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '6604.67'),
(218, 8, '30-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '549.40'),
(219, 8, '30-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '1994.17'),
(220, 8, '30-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '1250000.00'),
(221, 8, '30-05-24', NULL, 'ถอนเงินสด', NULL, NULL, '-1295060.00'),
(222, 8, '30-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '4032.43'),
(223, 8, '30-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '33485.62'),
(224, 8, '30-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '992.45'),
(225, 8, '30-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '707.00'),
(226, 8, '30-05-24', NULL, 'โอนเงิน', NULL, NULL, '-100000.00'),
(227, 8, '30-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '3104.66'),
(228, 8, '30-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '2883.06'),
(229, 8, '30-05-24', NULL, 'โอนเงิน', NULL, NULL, '-15200.00'),
(230, 8, '30-05-24', NULL, 'โอนเงิน', NULL, NULL, '-14250.00'),
(231, 8, '30-05-24', NULL, 'โอนเงิน', NULL, NULL, '-13300.00'),
(232, 8, '30-05-24', NULL, 'โอนเงิน', NULL, NULL, '-12825.00'),
(233, 8, '31-05-24', NULL, 'โอนเงิน', NULL, NULL, '-92436.00'),
(234, 8, '31-05-24', NULL, 'รับโอนเงิน', NULL, NULL, '92436.00'),
(235, 8, '31-05-24', NULL, 'โอนเงิน', NULL, NULL, '-12436.00'),
(236, 8, '31-05-24', NULL, 'โอนเงิน', NULL, NULL, '-80000.00'),
(237, 9, '01/07/2024', '01/07/2024', 'MISC DR\nTrf. Wd. Loans\n6018061667-00001', NULL, NULL, '-2100.00'),
(238, 9, '02/07/2024', '02/07/2024', 'TRF DEP SATM\n04B04B0A4902176', NULL, NULL, '20000.00'),
(239, 9, '02/07/2024', '02/07/2024', 'MISC DR\nTrf. Wd. Loans\n6018061659-00001', NULL, NULL, '-36800.00'),
(240, 9, '31/07/2024', '31/07/2024', 'MISC DR\nTrf. Wd. Loans\n6018061667-00001', NULL, NULL, '-2100.00'),
(241, 9, '31/07/2024', '31/07/2024', 'TRF DEP SATM\n04B04B0A7773891', NULL, NULL, '38900.00'),
(242, 9, '31/07/2024', '31/07/2024', 'MISC DR\nTrf. Wd. Loans\n6018061659-00001', NULL, NULL, '-36800.00'),
(243, 9, '31/07/2024', '31/07/2024', 'INTEREST CREDIT', NULL, NULL, '1.29'),
(244, 9, '31/07/2024', '31/07/2024', 'WITHHOLDING TAX DR', NULL, NULL, '-0.01'),
(245, 10, '30/09/2024', '01/10/2024', 'TRF DEP SATM\n04B04B0A6762183', NULL, NULL, '36800.00'),
(246, 10, '01/10/2024', '01/10/2024', 'MISC DR\nTrf. Wd. Loans\n6018061659-00001', NULL, NULL, '-36800.00'),
(247, 10, '31/10/2024', '31/10/2024', 'MISC DR\nTrf. Wd. Loans\n6018061667-00001', NULL, NULL, '-2100.00'),
(248, 10, '31/10/2024', '31/10/2024', 'INTEREST CREDIT', NULL, NULL, '1.91'),
(249, 10, '31/10/2024', '31/10/2024', 'WITHHOLDING TAX DR', NULL, NULL, '-0.01'),
(250, 11, '01/11/2024', '01/11/2024', 'TRF DEP SATM 04B04B0A6691687', NULL, NULL, '36800.00'),
(251, 11, '01/11/2024', '01/11/2024', 'MISC DR Trf. Wd. Loans 6018061659-00001', NULL, NULL, '-36800.00'),
(252, 11, '29/11/2024', '29/11/2024', 'INTEREST CREDIT', NULL, NULL, '1.27'),
(253, 11, '29/11/2024', '29/11/2024', 'WITHHOLDING TAX DR', NULL, NULL, '-0.01'),
(254, 12, '02/09/2024', '02/09/2024', 'MISC DR\nTrf. Wd. Loans\n6018061667-00001', NULL, NULL, '-2100.00'),
(255, 12, '03/09/2024', '03/09/2024', 'TRF DEP SATM\n04B04B0A7982792', NULL, NULL, '38000.00'),
(256, 12, '03/09/2024', '03/09/2024', 'MISC DR\nTrf. Wd. Loans\n6018061659-00001', NULL, NULL, '-36800.00'),
(257, 12, '30/09/2024', '30/09/2024', 'MISC DR\nTrf. Wd. Loans\n6018061667-00001', NULL, NULL, '-2100.00'),
(258, 12, '30/09/2024', '30/09/2024', 'INTEREST CREDIT', NULL, NULL, '2.45'),
(259, 12, '30/09/2024', '30/09/2024', 'WITHHOLDING TAX DR', NULL, NULL, '-0.02'),
(260, 13, '01-01-25', NULL, 'ยอดยกมา', NULL, NULL, '426778.79'),
(261, 13, '02-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '12812.00'),
(262, 13, '03-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '32413.00'),
(263, 13, '03-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '17012.00'),
(264, 13, '03-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '5243.00'),
(265, 13, '04-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '4250.00'),
(266, 13, '04-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '51193.00'),
(267, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2000.00'),
(268, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-5360.00'),
(269, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3460.00'),
(270, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-5200.00'),
(271, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2933.00'),
(272, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3700.00'),
(273, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-4100.00'),
(274, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-4400.00'),
(275, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3700.00'),
(276, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2360.00'),
(277, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-4000.00'),
(278, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2680.00'),
(279, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3170.00'),
(280, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3523.00'),
(281, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3400.00'),
(282, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2500.00'),
(283, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2276.00'),
(284, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2510.00'),
(285, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2393.00'),
(286, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2700.00'),
(287, 13, '04-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2250.00'),
(288, 13, '04-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '91747.00'),
(289, 13, '06-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '620.00'),
(290, 13, '06-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '40617.00'),
(291, 13, '06-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '1353.00'),
(292, 13, '06-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '149185.00'),
(293, 13, '06-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '1560.00'),
(294, 13, '06-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '1829.00'),
(295, 13, '06-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '2720.00'),
(296, 13, '06-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '1240.00'),
(297, 14, '10-03-25', NULL, 'ยอดยกมา', NULL, NULL, '528040.63'),
(298, 14, '10-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '108100.00'),
(299, 14, '10-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '4320.00'),
(300, 14, '10-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '4200.00'),
(301, 14, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '10.00'),
(302, 14, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '10.00'),
(303, 14, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '29.59'),
(304, 14, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '108.10'),
(305, 14, '11-03-25', '15:26', 'ฝากด้วยเช็ค', NULL, NULL, '55370.00'),
(306, 14, '12-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '98707.50'),
(307, 14, '12-03-25', '16:02', 'หักบัญชีด้วยเช็ค', NULL, NULL, '15233.00'),
(308, 14, '13-03-25', '11:15', 'ค่าธรรมเนียม', NULL, NULL, '98.71'),
(309, 14, '14-03-25', '21:03', 'หักบัญชีด้วยเช็ค', NULL, NULL, '40212.00'),
(310, 14, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '48688.00'),
(311, 14, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '20007.00'),
(312, 14, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '86628.00'),
(313, 14, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '108912.00'),
(314, 14, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '14720.00'),
(315, 14, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '120000.00'),
(316, 14, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '26388.00'),
(317, 14, '17-03-25', '12:26', 'ฝากด้วยเช็ค', NULL, NULL, '52256.00'),
(318, 14, '17-03-25', '12:26', 'ฝากด้วยเช็ค', NULL, NULL, '12582.00'),
(319, 14, '17-03-25', '12:26', 'ฝากด้วยเช็ค', NULL, NULL, '6150.00'),
(320, 14, '17-03-25', '12:27', 'ค่าธรรมเนียม', NULL, NULL, '10.00'),
(321, 14, '17-03-25', '12:27', 'ค่าธรรมเนียม', NULL, NULL, '12.58'),
(322, 14, '18-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '26.39'),
(323, 14, '18-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '108.91'),
(324, 15, '10-03-25', NULL, 'ยอดยกมา', NULL, NULL, '528040.63'),
(325, 15, '10-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '108100.00'),
(326, 15, '10-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '4320.00'),
(327, 15, '10-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '4200.00'),
(328, 15, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '10.00'),
(329, 15, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '10.00'),
(330, 15, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '29.59'),
(331, 15, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '108.10'),
(332, 15, '11-03-25', '15:26', 'ฝากด้วยเช็ค', NULL, NULL, '55370.00'),
(333, 15, '12-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '98707.50'),
(334, 15, '12-03-25', '16:02', 'หักบัญชีด้วยเช็ค', NULL, NULL, '15233.00'),
(335, 15, '13-03-25', '11:15', 'ค่าธรรมเนียม', NULL, NULL, '98.71'),
(336, 15, '14-03-25', '21:03', 'หักบัญชีด้วยเช็ค', NULL, NULL, '40212.00'),
(337, 15, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '48688.00'),
(338, 15, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '20007.00'),
(339, 15, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '86628.00'),
(340, 15, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '108912.00'),
(341, 15, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '14720.00'),
(342, 15, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '120000.00'),
(343, 15, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '26388.00'),
(344, 15, '17-03-25', '12:26', 'ฝากด้วยเช็ค', NULL, NULL, '52256.00'),
(345, 15, '17-03-25', '12:26', 'ฝากด้วยเช็ค', NULL, NULL, '12582.00'),
(346, 15, '17-03-25', '12:26', 'ฝากด้วยเช็ค', NULL, NULL, '6150.00'),
(347, 15, '17-03-25', '12:27', 'ค่าธรรมเนียม', NULL, NULL, '10.00'),
(348, 15, '17-03-25', '12:27', 'ค่าธรรมเนียม', NULL, NULL, '12.58'),
(349, 15, '18-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '26.39'),
(350, 15, '18-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '108.91'),
(351, 16, '06-01-25', NULL, 'ยอดยกมา', NULL, NULL, '771957.79'),
(352, 16, '07-01-25', '11:35', 'รับโอนเงิน', NULL, NULL, '2249.00'),
(353, 16, '07-01-25', '13:57', 'โอนเงิน', NULL, NULL, '-2621.00'),
(354, 16, '07-01-25', '14:57', 'รับโอนเงิน', NULL, NULL, '2500.00'),
(355, 16, '08-01-25', '08:49', 'รับโอนเงิน', NULL, NULL, '4370.00'),
(356, 16, '08-01-25', '11:05', 'รับโอนเงิน', NULL, NULL, '1155.02'),
(357, 16, '08-01-25', '11:30', 'รับโอนเงิน', NULL, NULL, '2285.00'),
(358, 16, '08-01-25', '13:28', 'รับโอนเงิน', NULL, NULL, '190.01'),
(359, 16, '08-01-25', '13:53', 'รับโอนเงิน', NULL, NULL, '10956.00'),
(360, 16, '08-01-25', '18:16', 'ค่าธรรมเนียม', NULL, NULL, '-600.00'),
(361, 16, '09-01-25', '10:37', 'รับโอนเงิน', NULL, NULL, '20000.44'),
(362, 16, '09-01-25', '14:41', 'รับโอนเงิน', NULL, NULL, '1020.00'),
(363, 16, '09-01-25', '14:45', 'รับโอนเงิน', NULL, NULL, '409.25'),
(364, 16, '09-01-25', '16:06', 'โอนเงิน', NULL, NULL, '-131040.00'),
(365, 16, '10-01-25', '12:29', 'รับโอนเงิน', NULL, NULL, '2700.00'),
(366, 16, '11-01-25', '11:10', 'รับโอนเงิน', NULL, NULL, '837.00'),
(367, 16, '11-01-25', '14:49', 'รับโอนเงิน', NULL, NULL, '8615.48'),
(368, 16, '11-01-25', '16:42', 'โอนเงิน', NULL, NULL, '-5900.00'),
(369, 16, '11-01-25', '16:42', 'โอนเงิน', NULL, NULL, '-5450.00'),
(370, 16, '11-01-25', '16:43', 'โอนเงิน', NULL, NULL, '-5250.00'),
(371, 16, '11-01-25', '16:43', 'โอนเงิน', NULL, NULL, '-4950.00'),
(372, 16, '11-01-25', '16:44', 'โอนเงิน', NULL, NULL, '-3750.00'),
(373, 16, '11-01-25', '16:44', 'โอนเงิน', NULL, NULL, '-4450.00'),
(374, 16, '11-01-25', '16:44', 'โอนเงิน', NULL, NULL, '-4850.00'),
(375, 16, '11-01-25', '16:45', 'โอนเงิน', NULL, NULL, '-5150.00'),
(376, 16, '11-01-25', '16:45', 'โอนเงิน', NULL, NULL, '-4450.00'),
(377, 16, '11-01-25', '16:46', 'โอนเงิน', NULL, NULL, '-3550.00'),
(378, 16, '11-01-25', '16:46', 'โอนเงิน', NULL, NULL, '-4750.00'),
(379, 16, '11-01-25', '16:46', 'โอนเงิน', NULL, NULL, '-4750.00'),
(380, 16, '11-01-25', '16:47', 'โอนเงิน', NULL, NULL, '-4050.00'),
(381, 16, '11-01-25', '16:47', 'โอนเงิน', NULL, NULL, '-4350.00'),
(382, 16, '11-01-25', '16:48', 'โอนเงิน', NULL, NULL, '-4150.00'),
(383, 16, '11-01-25', '16:48', 'โอนเงิน', NULL, NULL, '-2170.00'),
(384, 16, '11-01-25', '16:48', 'โอนเงิน', NULL, NULL, '-2850.00'),
(385, 16, '11-01-25', '16:49', 'โอนเงิน', NULL, NULL, '-3150.00'),
(386, 16, '11-01-25', '16:49', 'โอนเงิน', NULL, NULL, '-3000.00'),
(387, 16, '11-01-25', '16:50', 'โอนเงิน', NULL, NULL, '-2700.00'),
(388, 17, '11-01-25', NULL, 'ยอดยกมา', NULL, NULL, '611313.99'),
(389, 17, '11-01-25', '11-01-25', 'โอนเงิน', NULL, NULL, '-2500.00'),
(390, 17, '11-01-25', '11-01-25', 'โอนเงิน', NULL, NULL, '-2000.00'),
(391, 17, '13-01-25', '13-01-25', 'รับโอนเงิน', NULL, NULL, '7700.00'),
(392, 17, '13-01-25', '13-01-25', 'รับโอนเงิน', NULL, NULL, '3600.00'),
(393, 17, '13-01-25', '13-01-25', 'โอนเงิน', NULL, NULL, '-70000.00'),
(394, 17, '13-01-25', '13-01-25', 'รับโอนเงิน', NULL, NULL, '5000.00'),
(395, 17, '14-01-25', '14-01-25', 'รับโอนเงินข้ามเขต', NULL, NULL, '54577.39'),
(396, 17, '14-01-25', '14-01-25', 'รับโอนเงิน', NULL, NULL, '2736.00'),
(397, 17, '14-01-25', '14-01-25', 'รับโอนเงิน', NULL, NULL, '35970.00'),
(398, 17, '14-01-25', '14-01-25', 'รับโอนเงิน', NULL, NULL, '41054.00'),
(399, 17, '14-01-25', '14-01-25', 'รับโอนเงิน', NULL, NULL, '21100.40'),
(400, 17, '14-01-25', '14-01-25', 'รับโอนเงิน', NULL, NULL, '2425.50'),
(401, 17, '14-01-25', '14-01-25', 'รับโอนเงิน', NULL, NULL, '59434.11'),
(402, 17, '15-01-25', '15-01-25', 'รับโอนเงิน', NULL, NULL, '3600.08'),
(403, 17, '15-01-25', '15-01-25', 'รับโอนเงิน', NULL, NULL, '95.00'),
(404, 17, '15-01-25', '15-01-25', 'ชำระเงิน', NULL, NULL, '-2398.60'),
(405, 17, '15-01-25', '15-01-25', 'โอนเงิน', NULL, NULL, '-41644.00'),
(406, 17, '15-01-25', '15-01-25', 'ชำระเงิน', NULL, NULL, '-1000.00'),
(407, 17, '15-01-25', '15-01-25', 'รับโอนเงิน', NULL, NULL, '19560.00'),
(408, 17, '15-01-25', '15-01-25', 'รับโอนเงิน', NULL, NULL, '3814.00'),
(409, 17, '15-01-25', '15-01-25', 'รับโอนเงิน', NULL, NULL, '3320.00'),
(410, 17, '15-01-25', '15-01-25', 'รับโอนเงิน', NULL, NULL, '3087.50'),
(411, 17, '16-01-25', '16-01-25', 'โอนเงิน', NULL, NULL, '-139636.00'),
(412, 17, '16-01-25', '16-01-25', 'รับโอนเงิน', NULL, NULL, '1282.50'),
(413, 17, '16-01-25', '16-01-25', 'โอนเงิน', NULL, NULL, '-12750.00'),
(414, 17, '17-01-25', '17-01-25', 'รับโอนเงิน', NULL, NULL, '110.00'),
(415, 17, '17-01-25', '17-01-25', 'รับโอนเงิน', NULL, NULL, '21666.00'),
(416, 17, '18-01-25', '18-01-25', 'รับโอนเงิน', NULL, NULL, '24860.00'),
(417, 17, '18-01-25', '18-01-25', 'โอนเงิน', NULL, NULL, '-28873.00'),
(418, 17, '18-01-25', '18-01-25', 'รับโอนเงิน', NULL, NULL, '11000.00'),
(419, 17, '18-01-25', '18-01-25', 'โอนเงิน', NULL, NULL, '-10000.00'),
(420, 17, '18-01-25', '18-01-25', 'รับโอนเงิน', NULL, NULL, '13263.99'),
(421, 17, '18-01-25', '18-01-25', 'รับโอนเงิน', NULL, NULL, '5430.00'),
(422, 17, '18-01-25', '18-01-25', 'โอนเงิน', NULL, NULL, '-3461.00'),
(423, 18, '18-01-25', NULL, 'ยอดยกมา', NULL, NULL, '641737.86'),
(424, 18, '18-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '59426.39'),
(425, 18, '18-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '11100.00'),
(426, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-5450.00'),
(427, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-5250.00'),
(428, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-4950.00'),
(429, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3750.00'),
(430, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-4450.00'),
(431, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-4850.00'),
(432, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-5150.00'),
(433, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-4450.00'),
(434, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2450.00'),
(435, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-1000.00'),
(436, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-4750.00'),
(437, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3800.00'),
(438, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-4050.00'),
(439, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-4350.00'),
(440, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-4150.00'),
(441, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3100.00'),
(442, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2850.00'),
(443, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3150.00'),
(444, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3000.00'),
(445, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2100.00'),
(446, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2900.00'),
(447, 18, '18-01-25', NULL, 'โอนเงิน', NULL, NULL, '-2000.00'),
(448, 18, '20-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '409.28'),
(449, 18, '20-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '542.00'),
(450, 18, '21-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '684.00'),
(451, 18, '21-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '14500.32'),
(452, 18, '21-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '44074.00'),
(453, 18, '21-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '16843.00'),
(454, 18, '21-01-25', NULL, 'ชำระเงิน', NULL, NULL, '-199766.00'),
(455, 18, '21-01-25', NULL, 'โอนเงิน', NULL, NULL, '-29120.00'),
(456, 18, '22-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '6400.00'),
(457, 18, '22-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '6330.00'),
(458, 18, '22-01-25', NULL, 'โอนเงิน', NULL, NULL, '-17072.00'),
(459, 18, '22-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '976.00'),
(460, 19, '22-01-25', NULL, 'ยอดยกมา', NULL, NULL, '475114.85'),
(461, 19, '22-01-25', '16:06', 'โอนเงิน', NULL, NULL, '-173251.00'),
(462, 19, '23-01-25', '10:20', 'รับโอนเงิน', NULL, NULL, '11526.00'),
(463, 19, '23-01-25', '15:32', 'รับโอนเงิน', NULL, NULL, '566.00'),
(464, 19, '23-01-25', '17:19', 'ฝากด้วยเช็ค', NULL, NULL, '26040.00'),
(465, 19, '23-01-25', '17:19', 'ค่าธรรมเนียม', NULL, NULL, '-26.04'),
(466, 19, '24-01-25', '09:21', 'รับโอนเงิน', NULL, NULL, '11000.00'),
(467, 19, '24-01-25', '10:41', 'โอนเงิน', NULL, NULL, '-2895.00'),
(468, 19, '24-01-25', '10:41', 'โอนเงิน', NULL, NULL, '-1000.00'),
(469, 19, '24-01-25', '10:51', 'รับโอนเงิน', NULL, NULL, '290.00'),
(470, 19, '24-01-25', '11:18', 'รับโอนเงิน', NULL, NULL, '9576.97'),
(471, 19, '24-01-25', '11:44', 'โอนเงิน', NULL, NULL, '-263062.00'),
(472, 19, '24-01-25', '14:33', 'รับโอนเงิน', NULL, NULL, '950000.00'),
(473, 19, '24-01-25', '15:18', 'โอนเงิน', NULL, NULL, '-360162.00'),
(474, 19, '24-01-25', '15:22', 'โอนเงิน', NULL, NULL, '-16760.00'),
(475, 19, '24-01-25', '16:55', 'โอนเงิน', NULL, NULL, '-55196.00'),
(476, 19, '25-01-25', '11:45', 'โอนเงิน', NULL, NULL, '-30618.00'),
(477, 19, '25-01-25', '13:44', 'โอนเงิน', NULL, NULL, '-56175.00'),
(478, 19, '25-01-25', '16:16', 'โอนเงิน', NULL, NULL, '-32604.00'),
(479, 19, '25-01-25', '16:33', 'โอนเงิน', NULL, NULL, '-5910.00'),
(480, 19, '25-01-25', '16:33', 'โอนเงิน', NULL, NULL, '-4160.00'),
(481, 19, '25-01-25', '16:34', 'โอนเงิน', NULL, NULL, '-5452.00'),
(482, 19, '25-01-25', '16:34', 'โอนเงิน', NULL, NULL, '-3200.00'),
(483, 19, '25-01-25', '16:34', 'โอนเงิน', NULL, NULL, '-4450.00'),
(484, 19, '25-01-25', '16:35', 'โอนเงิน', NULL, NULL, '-2843.00'),
(485, 19, '25-01-25', '16:36', 'โอนเงิน', NULL, NULL, '-4080.00'),
(486, 19, '25-01-25', '16:36', 'โอนเงิน', NULL, NULL, '-4450.00'),
(487, 19, '25-01-25', '16:38', 'โอนเงิน', NULL, NULL, '-2244.00'),
(488, 19, '25-01-25', '16:38', 'โอนเงิน', NULL, NULL, '-1795.00'),
(489, 19, '25-01-25', '16:39', 'โอนเงิน', NULL, NULL, '-3210.00'),
(490, 19, '25-01-25', '16:39', 'โอนเงิน', NULL, NULL, '-3552.00'),
(491, 19, '25-01-25', '16:40', 'โอนเงิน', NULL, NULL, '-4350.00'),
(492, 19, '25-01-25', '16:40', 'โอนเงิน', NULL, NULL, '-3466.00'),
(493, 19, '25-01-25', '16:40', 'โอนเงิน', NULL, NULL, '-2920.00'),
(494, 19, '25-01-25', '16:41', 'โอนเงิน', NULL, NULL, '-2280.00'),
(495, 19, '25-01-25', '16:41', 'โอนเงิน', NULL, NULL, '-2769.00'),
(496, 20, '10-03-25', NULL, 'ยอดยกมา', NULL, NULL, '528040.63'),
(497, 20, '10-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '108100.00'),
(498, 20, '10-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '4320.00'),
(499, 20, '10-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '4200.00'),
(500, 20, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '10.00'),
(501, 20, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '10.00'),
(502, 20, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '29.59'),
(503, 20, '11-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '108.10'),
(504, 20, '11-03-25', '15:26', 'ฝากด้วยเช็ค', NULL, NULL, '55370.00'),
(505, 20, '12-03-25', '11:44', 'ฝากด้วยเช็ค', NULL, NULL, '98707.50'),
(506, 20, '12-03-25', '16:02', 'หักบัญชีด้วยเช็ค', NULL, NULL, '15233.00'),
(507, 20, '13-03-25', '11:15', 'ค่าธรรมเนียม', NULL, NULL, '98.71'),
(508, 20, '14-03-25', '21:03', 'หักบัญชีด้วยเช็ค', NULL, NULL, '40212.00'),
(509, 20, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '48688.00'),
(510, 20, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '20007.00'),
(511, 20, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '86628.00'),
(512, 20, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '108912.00'),
(513, 20, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '14720.00'),
(514, 20, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '120000.00'),
(515, 20, '17-03-25', '11:35', 'ฝากด้วยเช็ค', NULL, NULL, '26388.00'),
(516, 20, '17-03-25', '12:26', 'ฝากด้วยเช็ค', NULL, NULL, '52256.00'),
(517, 20, '17-03-25', '12:26', 'ฝากด้วยเช็ค', NULL, NULL, '12582.00'),
(518, 20, '17-03-25', '12:26', 'ฝากด้วยเช็ค', NULL, NULL, '6150.00'),
(519, 20, '17-03-25', '12:27', 'ค่าธรรมเนียม', NULL, NULL, '10.00'),
(520, 20, '17-03-25', '12:27', 'ค่าธรรมเนียม', NULL, NULL, '12.58'),
(521, 20, '18-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '26.39'),
(522, 20, '18-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '108.91'),
(523, 21, '25-01-25', NULL, 'ยอดยกมา', NULL, NULL, '431233.78'),
(524, 21, '25-01-25', '16:41', 'โอนเงิน', NULL, NULL, '-3000.00'),
(525, 21, '25-01-25', '16:42', 'โอนเงิน', NULL, NULL, '-2700.00'),
(526, 21, '25-01-25', '16:42', 'โอนเงิน', NULL, NULL, '-2500.00'),
(527, 21, '25-01-25', '16:42', 'โอนเงิน', NULL, NULL, '-2000.00'),
(528, 21, '27-01-25', '08:45', 'ชำระเงิน', NULL, NULL, '-413852.00'),
(529, 21, '27-01-25', '10:40', 'รับโอนเงิน', NULL, NULL, '370.00'),
(530, 21, '27-01-25', '11:27', 'รับโอนเงิน', NULL, NULL, '9897.50'),
(531, 21, '27-01-25', '11:43', 'ฝากด้วยเช็ค', NULL, NULL, '79005.00'),
(532, 21, '27-01-25', '11:43', 'ฝากด้วยเช็ค', NULL, NULL, '7464.00'),
(533, 21, '27-01-25', '12:52', 'รับโอนเงิน', NULL, NULL, '9218.00'),
(534, 21, '27-01-25', '14:47', 'โอนเงิน', NULL, NULL, '-8951.00'),
(535, 21, '27-01-25', '15:06', 'รับโอนเงิน', NULL, NULL, '1070.00'),
(536, 21, '27-01-25', '16:37', 'โอนเงิน', NULL, NULL, '-500.00'),
(537, 21, '27-01-25', '16:37', 'โอนเงิน', NULL, NULL, '-500.00'),
(538, 21, '27-01-25', '16:37', 'โอนเงิน', NULL, NULL, '-500.00'),
(539, 21, '27-01-25', '16:37', 'โอนเงิน', NULL, NULL, '-500.00'),
(540, 21, '27-01-25', '16:38', 'โอนเงิน', NULL, NULL, '-500.00'),
(541, 21, '27-01-25', '16:38', 'โอนเงิน', NULL, NULL, '-500.00'),
(542, 21, '27-01-25', '16:38', 'โอนเงิน', NULL, NULL, '-500.00'),
(543, 21, '27-01-25', '16:38', 'โอนเงิน', NULL, NULL, '-500.00'),
(544, 21, '27-01-25', '16:39', 'โอนเงิน', NULL, NULL, '-500.00'),
(545, 21, '27-01-25', '16:39', 'โอนเงิน', NULL, NULL, '-500.00'),
(546, 21, '27-01-25', '16:39', 'โอนเงิน', NULL, NULL, '-500.00'),
(547, 21, '27-01-25', '16:40', 'โอนเงิน', NULL, NULL, '-500.00'),
(548, 21, '27-01-25', '16:40', 'โอนเงิน', NULL, NULL, '-500.00'),
(549, 21, '27-01-25', '16:40', 'โอนเงิน', NULL, NULL, '-500.00'),
(550, 21, '27-01-25', '16:41', 'โอนเงิน', NULL, NULL, '-500.00'),
(551, 21, '27-01-25', '16:41', 'โอนเงิน', NULL, NULL, '-500.00'),
(552, 21, '27-01-25', '16:41', 'โอนเงิน', NULL, NULL, '-500.00'),
(553, 21, '27-01-25', '16:42', 'โอนเงิน', NULL, NULL, '-500.00'),
(554, 21, '27-01-25', '17:12', 'รับโอนเงิน', NULL, NULL, '9603.81'),
(555, 21, '27-01-25', '18:45', 'รับโอนเงิน', NULL, NULL, '14487.50'),
(556, 21, '28-01-25', '11:26', 'ค่าธรรมเนียม', NULL, NULL, '-79.01'),
(557, 21, '28-01-25', '11:56', 'รับโอนเงิน', NULL, NULL, '2115.05'),
(558, 22, '28-01-25', NULL, 'ยอดยกมา', NULL, NULL, '121882.63'),
(559, 22, '29-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '19754.53'),
(560, 22, '29-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '53737.33'),
(561, 22, '30-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '40000.00'),
(562, 22, '30-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '14491.00'),
(563, 22, '30-01-25', NULL, 'โอนเงิน', NULL, NULL, '-3691.00'),
(564, 22, '30-01-25', NULL, 'ฝากด้วยเช็ค', NULL, NULL, '7189.00'),
(565, 22, '30-01-25', NULL, 'ฝากด้วยเช็ค', NULL, NULL, '13970.00'),
(566, 22, '30-01-25', NULL, 'ฝากด้วยเช็ค', NULL, NULL, '14350.00'),
(567, 22, '30-01-25', NULL, 'ฝากด้วยเช็ค', NULL, NULL, '5000.00'),
(568, 22, '30-01-25', NULL, 'ฝากด้วยเช็ค', NULL, NULL, '185972.00'),
(569, 22, '30-01-25', NULL, 'ฝากด้วยเช็ค', NULL, NULL, '4144.00'),
(570, 22, '30-01-25', NULL, 'ฝากด้วยเช็ค', NULL, NULL, '139627.00'),
(571, 22, '30-01-25', NULL, 'ฝากด้วยเช็ค', NULL, NULL, '7617.00'),
(572, 22, '30-01-25', NULL, 'ฝากด้วยเช็ค', NULL, NULL, '7206.45'),
(573, 22, '30-01-25', NULL, 'ฝากด้วยเช็ค', NULL, NULL, '13230.00'),
(574, 22, '30-01-25', NULL, 'ฝากด้วยเช็ค', NULL, NULL, '16068.00'),
(575, 22, '30-01-25', NULL, 'ค่าธรรมเนียม', NULL, NULL, '-10.00'),
(576, 22, '30-01-25', NULL, 'ค่าธรรมเนียม', NULL, NULL, '-16.07'),
(577, 22, '30-01-25', NULL, 'ค่าธรรมเนียม', NULL, NULL, '-13.23'),
(578, 22, '30-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '268438.01'),
(579, 22, '30-01-25', NULL, 'โอนเงิน', NULL, NULL, '-1979.50'),
(580, 22, '30-01-25', NULL, 'โอนเงิน', NULL, NULL, '-58542.00'),
(581, 22, '31-01-25', NULL, 'โอนเงิน', NULL, NULL, '-1850.00'),
(582, 22, '31-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '485.00'),
(583, 22, '31-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '31874.00'),
(584, 22, '31-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '556.40'),
(585, 22, '31-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '865.00'),
(586, 22, '31-01-25', NULL, 'ค่าธรรมเนียม', NULL, NULL, '-10.00'),
(587, 22, '31-01-25', NULL, 'ค่าธรรมเนียม', NULL, NULL, '-13.97'),
(588, 22, '31-01-25', NULL, 'ค่าธรรมเนียม', NULL, NULL, '-185.97'),
(589, 23, '31-01-25', NULL, 'ยอดยกมา', NULL, NULL, '900145.61'),
(590, 23, '31-01-25', '11:18', 'ค่าธรรมเนียม Cheque Collection Fee BBL 0583 เช็คเลขที่ 00219672', NULL, NULL, '-10.00'),
(591, 23, '31-01-25', '11:18', 'ค่าธรรมเนียม Cheque Collection Fee TTB 0359 เช็คเลขที่ 88021891', NULL, NULL, '-139.63'),
(592, 23, '31-01-25', '11:18', 'ค่าธรรมเนียม Cheque Collection Fee TTB 0732 เช็คเลขที่ 88006643', NULL, NULL, '-14.35'),
(593, 23, '31-01-25', '11:18', 'ค่าธรรมเนียม Cheque Collection Fee BBL 0402 เช็คเลขที่ 00545674', NULL, NULL, '-10.00'),
(594, 23, '31-01-25', '11:18', 'ค่าธรรมเนียม Cheque Collection Fee BAY 0356 เช็คเลขที่ 55438434', NULL, NULL, '-10.00'),
(595, 23, '31-01-25', '14:38', 'รับโอนเงิน จาก SCB X6068 บริษัท พัทยากลาง อ++ รหัสอ้างอิง K0736570', NULL, NULL, '13054.00'),
(596, 23, '31-01-25', '15:12', 'รับโอนเงินข้ามเขต', NULL, NULL, '22871.00'),
(597, 23, '31-01-25', '16:42', 'รับโอนเงิน จาก: SCB X5835 ร้าน ลืมกิมเส็ง Tes', NULL, NULL, '56443.00'),
(598, 23, '31-01-25', '16:52', 'โอนเงิน โอนไป X9183 น.ส. ธันยพัฒน์ เอก++', NULL, NULL, '-15400.00'),
(599, 24, '18-03-25', NULL, 'ยอดยกมา', NULL, NULL, '1239209.94'),
(600, 24, '18-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '-120.00'),
(601, 24, '18-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '-48.69'),
(602, 24, '18-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '-20.01'),
(603, 24, '18-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '-14.72'),
(604, 24, '18-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '-86.63'),
(605, 24, '19-03-25', '11:33', 'ฝากด้วยเช็ค', NULL, NULL, '130348.23'),
(606, 24, '19-03-25', '15:52', 'หักบัญชีด้วยเช็ค', NULL, NULL, '-36915.00'),
(607, 24, '20-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '-130.35'),
(608, 24, '20-03-25', '11:33', 'ฝากด้วยเช็ค', NULL, NULL, '42553.00'),
(609, 24, '20-03-25', '11:33', 'ฝากด้วยเช็ค', NULL, NULL, '82021.00'),
(610, 24, '20-03-25', '11:33', 'ฝากด้วยเช็ค', NULL, NULL, '120000.00'),
(611, 24, '20-03-25', '11:33', 'ฝากด้วยเช็ค', NULL, NULL, '79842.00'),
(612, 24, '20-03-25', '11:33', 'ฝากด้วยเช็ค', NULL, NULL, '18110.00'),
(613, 24, '20-03-25', '12:00', 'ฝากด้วยเช็ค', NULL, NULL, '2200.00'),
(614, 24, '20-03-25', '12:01', 'ค่าธรรมเนียม', NULL, NULL, '-10.00'),
(615, 24, '21-03-25', '11:15', 'ค่าธรรมเนียม', NULL, NULL, '-42.55'),
(616, 24, '21-03-25', '11:15', 'ค่าธรรมเนียม', NULL, NULL, '-18.11'),
(617, 24, '21-03-25', '11:15', 'ค่าธรรมเนียม', NULL, NULL, '-79.84'),
(618, 24, '21-03-25', '11:15', 'ค่าธรรมเนียม', NULL, NULL, '-120.00'),
(619, 24, '21-03-25', '15:49', 'หักบัญชีด้วยเช็ค', NULL, NULL, '-65312.00'),
(620, 24, '24-03-25', '11:46', 'ฝากด้วยเช็ค', NULL, NULL, '11180.00'),
(621, 24, '24-03-25', '16:56', 'ฝากด้วยเช็ค', NULL, NULL, '53063.00'),
(622, 24, '24-03-25', '16:56', 'ฝากด้วยเช็ค', NULL, NULL, '2900.00'),
(623, 24, '24-03-25', '16:56', 'ฝากด้วยเช็ค', NULL, NULL, '6916.48'),
(624, 24, '24-03-25', '21:04', 'หักบัญชีด้วยเช็ค', NULL, NULL, '-159886.00'),
(625, 25, NULL, NULL, 'ISBT 0106', NULL, NULL, '1483312.00'),
(626, 25, NULL, NULL, 'GSB 1056', NULL, NULL, '23082640.00'),
(627, 25, NULL, NULL, 'KTB 0247', NULL, NULL, '10158916.00'),
(628, 25, NULL, NULL, 'KTB 0247', NULL, NULL, '10158915.00'),
(629, 25, NULL, NULL, 'SCB 0504', NULL, NULL, '264203.00'),
(630, 25, NULL, NULL, 'UOBT 0011', NULL, NULL, '10168556.00'),
(631, 25, NULL, NULL, 'UOBT 0011', NULL, NULL, '10421303.00'),
(632, 25, NULL, NULL, 'GSB 0507', NULL, NULL, '22510810.00'),
(633, 25, NULL, NULL, 'TTB 0345', NULL, NULL, '88010359.00'),
(634, 25, NULL, NULL, 'ISBT 0106', NULL, NULL, '1483313.00'),
(635, 25, NULL, NULL, 'TTB 0781', NULL, NULL, '88000834.00'),
(636, 25, NULL, NULL, 'SCB 0607', NULL, NULL, '581609.00'),
(637, 25, NULL, NULL, 'KBANK 0143', NULL, NULL, '34920412.00'),
(638, 25, NULL, NULL, 'KBANK 0143', NULL, NULL, '34920412.00'),
(639, 25, NULL, NULL, 'GSB 0507', NULL, NULL, '22510810.00'),
(640, 25, NULL, NULL, 'SCB 0607', NULL, NULL, '581609.00'),
(641, 25, NULL, NULL, 'TTB 0781', NULL, NULL, '88000834.00'),
(642, 25, NULL, NULL, 'ISBT 0106', NULL, NULL, '1483313.00'),
(643, 25, NULL, NULL, 'BAY 0314', NULL, NULL, '56030451.00'),
(644, 25, NULL, NULL, 'SCB 0850', NULL, NULL, '16218426.00'),
(645, 25, NULL, NULL, 'CIMBT 0009', NULL, NULL, '10004755.00'),
(646, 25, NULL, NULL, 'KTB 0916', NULL, NULL, '10250935.00'),
(647, 26, '24-03-25', NULL, 'ยอดยกมา', NULL, NULL, '1525539.75'),
(648, 26, '25-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '-11.18'),
(649, 26, '25-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '-10.00'),
(650, 26, '25-03-25', '11:17', 'ค่าธรรมเนียม', NULL, NULL, '-10.00'),
(651, 26, '25-03-25', '11:43', 'ฝากด้วยเช็ค', NULL, NULL, '2270.00'),
(652, 26, '25-03-25', '11:43', 'ฝากด้วยเช็ค', NULL, NULL, '85157.00'),
(653, 26, '25-03-25', '17:25', 'รับโอนเงิน', NULL, NULL, '27024.23'),
(654, 26, '25-03-25', '21:05', 'หักบัญชีด้วยเช็ค', NULL, NULL, '-96470.00'),
(655, 26, '26-03-25', '11:15', 'ค่าธรรมเนียม', NULL, NULL, '-85.16'),
(656, 26, '26-03-25', '11:15', 'ค่าธรรมเนียม', NULL, NULL, '-10.00'),
(657, 26, '26-03-25', '21:03', 'หักบัญชีด้วยเช็ค', NULL, NULL, '-55740.00'),
(658, 26, '27-03-25', '15:46', 'ฝากด้วยเช็ค', NULL, NULL, '38987.00'),
(659, 26, '27-03-25', '15:46', 'ฝากด้วยเช็ค', NULL, NULL, '54619.00'),
(660, 26, '27-03-25', '15:46', 'ฝากด้วยเช็ค', NULL, NULL, '6335.00'),
(661, 26, '27-03-25', '15:57', 'ฝากด้วยเช็ค', NULL, NULL, '50000.00'),
(662, 26, '27-03-25', '15:57', 'ฝากด้วยเช็ค', NULL, NULL, '58529.23'),
(663, 26, '27-03-25', '15:58', 'ค่าธรรมเนียม', NULL, NULL, '-50.00'),
(664, 26, '27-03-25', '15:58', 'ค่าธรรมเนียม', NULL, NULL, '-58.53'),
(665, 26, '27-03-25', '16:21', 'หักบัญชีด้วยเช็ค', NULL, NULL, '-16252.00'),
(666, 26, '28-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '-10.00'),
(667, 26, '28-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '-38.99'),
(668, 26, '28-03-25', '11:16', 'ค่าธรรมเนียม', NULL, NULL, '-54.62'),
(669, 26, '28-03-25', '11:43', 'ฝากด้วยเช็ค', NULL, NULL, '30553.00'),
(670, 26, '28-03-25', '12:06', 'ฝากด้วยเช็ค', NULL, NULL, '41898.00'),
(671, 26, '28-03-25', '12:06', 'ค่าธรรมเนียม', NULL, NULL, '-41.90'),
(672, 27, '01-01-25', NULL, 'ยอดยกมา', NULL, NULL, '1749088.32'),
(673, 27, '10-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '1140.00'),
(674, 27, '12-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '81664.81'),
(675, 27, '15-01-25', NULL, 'รับโอนเงินข้ามเขต', NULL, NULL, '49940.00'),
(676, 27, '17-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '62176.90'),
(677, 27, '17-01-25', NULL, 'รับโอนเงินข้ามเขต', NULL, NULL, '4808.28'),
(678, 27, '21-01-25', NULL, 'รับโอนเงิน', NULL, NULL, '4115.66'),
(679, 27, '22-01-25', NULL, 'หักเงินธุรกรรม ตปท.', NULL, NULL, '-1295836.96'),
(680, 28, '31-01-25', NULL, 'ยอดยกมา', NULL, NULL, '900145.61'),
(681, 28, '31-01-25', '11:18', 'ค่าธรรมเนียม', NULL, NULL, '-10.00'),
(682, 28, '31-01-25', '11:18', 'ค่าธรรมเนียม', NULL, NULL, '-139.63'),
(683, 28, '31-01-25', '11:18', 'ค่าธรรมเนียม', NULL, NULL, '-14.35'),
(684, 28, '31-01-25', '11:18', 'ค่าธรรมเนียม', NULL, NULL, '-10.00'),
(685, 28, '31-01-25', '11:18', 'ค่าธรรมเนียม', NULL, NULL, '-10.00'),
(686, 28, '31-01-25', '14:38', 'รับโอนเงิน', NULL, NULL, '13054.00'),
(687, 28, '31-01-25', '15:12', 'รับโอนเงินข้ามเขต', NULL, NULL, '22871.00'),
(688, 28, '31-01-25', '16:42', 'รับโอนเงิน', NULL, NULL, '56443.00'),
(689, 28, '31-01-25', '16:52', 'โอนเงิน', NULL, NULL, '-15400.00'),
(690, 29, NULL, NULL, 'AMEX', NULL, NULL, '0.00'),
(691, 29, NULL, NULL, 'JCB', NULL, NULL, '0.00'),
(692, 29, NULL, NULL, 'JCB-AFF', NULL, NULL, '0.00'),
(693, 29, NULL, NULL, 'JCB-AFF-P', NULL, NULL, '0.00'),
(694, 29, NULL, NULL, 'JCB-P', NULL, NULL, '0.00'),
(695, 29, NULL, NULL, 'LCS-MCA', NULL, NULL, '0.00'),
(696, 29, NULL, NULL, 'LCS-VSA', NULL, NULL, '0.00'),
(697, 29, NULL, NULL, 'LCS-VSA-P', NULL, NULL, '0.00'),
(698, 29, NULL, NULL, 'MCA', NULL, NULL, '0.00'),
(699, 29, NULL, NULL, 'MCA-AFF', NULL, NULL, '0.00'),
(700, 29, NULL, NULL, 'MCA-AFF-P', NULL, NULL, '0.00'),
(701, 29, NULL, NULL, 'MCA-DCC', NULL, NULL, '0.00'),
(702, 29, NULL, NULL, 'MCA-DCC-P', NULL, NULL, '0.00'),
(703, 29, NULL, NULL, 'MCA-INT', NULL, NULL, '0.00'),
(704, 29, NULL, NULL, 'MCA-INT-P', NULL, NULL, '775.00'),
(705, 29, NULL, NULL, 'MCA-P', NULL, NULL, '1509.00'),
(706, 29, NULL, NULL, 'MCA-SCB-P', NULL, NULL, '0.00'),
(707, 29, NULL, NULL, 'MCE', NULL, NULL, '0.00'),
(708, 29, NULL, NULL, 'QR-JCB', NULL, NULL, '0.00'),
(709, 29, NULL, NULL, 'QR-MCA', NULL, NULL, '0.00'),
(710, 29, NULL, NULL, 'QR-UPI', NULL, NULL, '0.00'),
(711, 29, NULL, NULL, 'QR-VSA', NULL, NULL, '0.00'),
(712, 29, NULL, NULL, 'THSTD-P', NULL, NULL, '0.00'),
(713, 29, NULL, NULL, 'TPN', NULL, NULL, '0.00'),
(714, 29, NULL, NULL, 'UP', NULL, NULL, '0.00'),
(715, 29, NULL, NULL, 'VSA', NULL, NULL, '0.00'),
(716, 29, NULL, NULL, 'VSA-AFF', NULL, NULL, '0.00'),
(717, 29, NULL, NULL, 'VSA-AFF-P', NULL, NULL, '0.00'),
(718, 29, NULL, NULL, 'VSA-DCC', NULL, NULL, '0.00'),
(719, 29, NULL, NULL, 'VSA-DCC-P', NULL, NULL, '0.00'),
(720, 29, NULL, NULL, 'VSA-INT', NULL, NULL, '0.00'),
(721, 29, NULL, NULL, 'VSA-INT-P', NULL, NULL, '0.00'),
(722, 29, NULL, NULL, 'VSA-P', NULL, NULL, '11132.00'),
(723, 29, NULL, NULL, 'VSA-SCB-P', NULL, NULL, '1016.00'),
(724, 29, NULL, NULL, 'VSCCCO', NULL, NULL, '0.00'),
(725, 29, NULL, NULL, 'VSPPCO', NULL, NULL, '0.00');

-- --------------------------------------------------------

--
-- Table structure for table `ocr_documents`
--

CREATE TABLE `ocr_documents` (
  `id` int(11) NOT NULL,
  `document_type` varchar(50) DEFAULT NULL,
  `filename` varchar(255) DEFAULT NULL,
  `content` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`content`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `ocr_documents`
--

INSERT INTO `ocr_documents` (`id`, `document_type`, `filename`, `content`, `created_at`) VALUES
(1, 'thai_doc', 'à¸à¸à¸à¸²à¸£à¹à¸à¸´à¸à¸à¸µà¸à¹à¸­à¸.jpg', '{\n  \"text\": [\n    \"D\\nวัน เดือน ปี\\nMY\\nล่าดับ\\nAntio\\nDEP. NO. CODE\\nตอน\\nWITHDRAWAL\\nฝาก\\nDEPOSIT\\nst\\n#A\\nเหนือ\\nBALANCE\\n##\\nหมายเลข\\nMACH, NO.\\n14/11/23 04 TRF ********40,804.45\\n14/11/23 98 TRW ***** **10,000.00\\n********45,481.03 0098M\\n********35,481.03 0098M\\n14/11/23 98 TRW *\\n14/11/23 98 PPP ***\\n1,000.00\\n***1,310.00\\n********34,481.03 0098M\\n********33,171.03 0098M\\n16/11/23 98 TRW\\n16/11/23 98 PPP ***\\n**10,000.00\\n******607.00\\n19/11/23 98 TPP **\\n*****300.00\\n20/11/23 98 PPP **** ****1,510.00\\n20/11/23 03 PMG\\n*****459.00\\n20/11/23 10 NBW *********1,500.00\\n20/11/23 00 LON ********17,100.00\\n6\\n********23,171.03 0098M\\n********22,564.03 0098M\\n********22, 264.03 0098M\\n********20, 754.03 0098M\\n********20, 295.03 0098M\\n********18,795.03 00067\\n*******1,695.03 0000A\\n9\\n18\\n15\\n21/11/23 98 PPP *********1,333.68\\n23/11/23 14 DEP\\n*********361.35 0098M³\\n********90,000.00 ********90,361.35 168477\\n15/12/23\\nCMB\\n17/12/23 98 PPP\\n17/12/23 62 TPP\\n17/12/23 00 TPP\\n*******189.474/19 *******279,835.54 0000A\\n**2.635.60\\n*******277,199.94 0098M\\n***********659.00 *******277,858.94 0004\\n***********660.00 *******278,518.94 0025M\\n*******206,301.96 0098M\\n19/12/23 03 TRF ********72,216.98\\n20/12/23 02 TSA\\n*******300,000.00 *******506,301.96 116174\\n05/01/24\\nCMB *******447,036.66\\n25\\n********59,265.30 000036\\n==\\nธนาคารกรุงเทพ จำกัด (มหาชน)\\n6754207\"\n  ],\n  \"time\": 0.9760558605194092,\n  \"iapp\": {\n    \"page\": 0,\n    \"char\": 1288\n  }\n}', '2025-05-20 09:47:07'),
(2, 'thai_doc', 'à¸à¸à¸à¸²à¸£à¹à¸à¸´à¸à¸à¸µà¸à¹à¸­à¸.jpg', '{\n  \"message\": \"success\",\n  \"raw\": {},\n  \"processed\": {\n    \"statementType\": \"สมุดบัญชีธนาคาร\",\n    \"statementDate\": null,\n    \"dueDate\": null,\n    \"cardNumber\": null,\n    \"cardHolderName\": null,\n    \"bankName\": \"ธนาคารกรุงเทพ จำกัด (มหาชน)\",\n    \"bankAddress\": null,\n    \"bankTaxID\": null,\n    \"bankPhone\": null,\n    \"bankFax\": null,\n    \"creditLimit\": null,\n    \"closingDate\": null,\n    \"newBalancePayment\": null,\n    \"minimumPaymentDue\": null,\n    \"interestRate\": null,\n    \"paymentByDebitAccountNo\": null,\n    \"transactions\": [\n      {\n        \"transactionDate\": \"14/11/23\",\n        \"postingDate\": null,\n        \"description\": \"TRF\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 40804.45\n      },\n      {\n        \"transactionDate\": \"14/11/23\",\n        \"postingDate\": null,\n        \"description\": \"TRW\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 10000\n      },\n      {\n        \"transactionDate\": \"14/11/23\",\n        \"postingDate\": null,\n        \"description\": \"TRW\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 1000\n      },\n      {\n        \"transactionDate\": \"14/11/23\",\n        \"postingDate\": null,\n        \"description\": \"PPP\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 1310\n      },\n      {\n        \"transactionDate\": \"16/11/23\",\n        \"postingDate\": null,\n        \"description\": \"TRW\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 10000\n      },\n      {\n        \"transactionDate\": \"16/11/23\",\n        \"postingDate\": null,\n        \"description\": \"PPP\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 607\n      },\n      {\n        \"transactionDate\": \"19/11/23\",\n        \"postingDate\": null,\n        \"description\": \"TPP\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 300\n      },\n      {\n        \"transactionDate\": \"20/11/23\",\n        \"postingDate\": null,\n        \"description\": \"PPP\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 1510\n      },\n      {\n        \"transactionDate\": \"20/11/23\",\n        \"postingDate\": null,\n        \"description\": \"PMG\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 459\n      },\n      {\n        \"transactionDate\": \"20/11/23\",\n        \"postingDate\": null,\n        \"description\": \"NBW\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 1500\n      },\n      {\n        \"transactionDate\": \"20/11/23\",\n        \"postingDate\": null,\n        \"description\": \"LON\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 17100\n      },\n      {\n        \"transactionDate\": \"21/11/23\",\n        \"postingDate\": null,\n        \"description\": \"PPP\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 1333.68\n      },\n      {\n        \"transactionDate\": \"23/11/23\",\n        \"postingDate\": null,\n        \"description\": \"DEP\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 90000\n      },\n      {\n        \"transactionDate\": \"15/12/23\",\n        \"postingDate\": null,\n        \"description\": \"CMB\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 189474.19\n      },\n      {\n        \"transactionDate\": \"17/12/23\",\n        \"postingDate\": null,\n        \"description\": \"PPP\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 2635.6\n      },\n      {\n        \"transactionDate\": \"17/12/23\",\n        \"postingDate\": null,\n        \"description\": \"TPP\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 659\n      },\n      {\n        \"transactionDate\": \"17/12/23\",\n        \"postingDate\": null,\n        \"description\": \"TPP\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 660\n      },\n      {\n        \"transactionDate\": \"19/12/23\",\n        \"postingDate\": null,\n        \"description\": \"TRF\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 72216.98\n      },\n      {\n        \"transactionDate\": \"20/12/23\",\n        \"postingDate\": null,\n        \"description\": \"TSA\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 300000\n      },\n      {\n        \"transactionDate\": \"05/01/24\",\n        \"postingDate\": null,\n        \"description\": \"CMB\",\n        \"foreignAmount\": null,\n        \"foreignCurrencyCode\": null,\n        \"amountTHB\": 447036.66\n      }\n    ],\n    \"payments_adjustment_others\": [],\n    \"previousBalance\": null,\n    \"thisPeriodBalance\": null,\n    \"totalPayments\": null,\n    \"totalInterestCharges\": null,\n    \"reward\": {\n      \"rewardAccumulatedPoints\": null,\n      \"rewardPointsEarned\": null,\n      \"bonusPointsEarned\": null,\n      \"pointsAdjustedThisMonth\": null,\n      \"pointsRedeemed\": null,\n      \"pointsOutstanding\": null\n    },\n    \"paymentBarcodeNo\": null\n  },\n  \"template\": \"creditcard-statement\",\n  \"iapp\": {\n    \"page\": 1,\n    \"char\": 1287\n  },\n  \"process_ms\": 14534\n}', '2025-05-20 10:03:12'),
(3, 'iapp_doc', 'Screenshot_20250528_181058_Gallery.jpg', '{\"text\":[\"D\\nวัน เดือน ปี\\nMY\\nล่าดับ\\nAntio\\nDEP. NO. CODE\\nตอน\\nWITHDRAWAL\\nฝาก\\nDEPOSIT\\nst\\n#A\\nเหนือ\\nBALANCE\\n##\\nหมายเลข\\nMACH, NO.\\n14/11/23 04 TRF ********40,804.45\\n14/11/23 98 TRW ***** **10,000.00\\n********45,481.03 0098M\\n********35,481.03 0098M\\n14/11/23 98 TRW *\\n14/11/23 98 PPP ***\\n1,000.00\\n***1,310.00\\n********34,481.03 0098M\\n********33,171.03 0098M\\n16/11/23 98 TRW\\n16/11/23 98 PPP ***\\n**10,000.00\\n******607.00\\n19/11/23 98 TPP **\\n*****300.00\\n20/11/23 98 PPP **** ****1,510.00\\n20/11/23 03 PMG\\n*****459.00\\n20/11/23 10 NBW *********1,500.00\\n20/11/23 00 LON ********17,100.00\\n6\\n********23,171.03 0098M\\n********22,564.03 0098M\\n********22, 264.03 0098M\\n********20, 754.03 0098M\\n********20, 295.03 0098M\\n********18,795.03 00067\\n*******1,695.03 0000A\\n9\\n18\\n15\\n21/11/23 98 PPP *********1,333.68\\n23/11/23 14 DEP\\n*********361.35 0098M³\\n********90,000.00 ********90,361.35 168477\\n15/12/23\\nCMB\\n17/12/23 98 PPP\\n17/12/23 62 TPP\\n17/12/23 00 TPP\\n*******189.474/19 *******279,835.54 0000A\\n**2.635.60\\n*******277,199.94 0098M\\n***********659.00 *******277,858.94 0004\\n***********660.00 *******278,518.94 0025M\\n*******206,301.96 0098M\\n19/12/23 03 TRF ********72,216.98\\n20/12/23 02 TSA\\n*******300,000.00 *******506,301.96 116174\\n05/01/24\\nCMB *******447,036.66\\n25\\n********59,265.30 000036\\n==\\nธนาคารกรุงเทพ จำกัด (มหาชน)\\n6754207\"],\"time\":1.0601725578308105,\"iapp\":{\"page\":0,\"char\":1288}}', '2025-05-29 01:49:45'),
(4, 'iapp_doc', 'img-522134140-0001_0.jpg', '{\"text\":[\"KBPDF (FM001-V.6) 01/1A2-0 (05-19;\\nรายการเดินบัญชีเงินฝากออมทรัพย์ (มีรายละเอียด)\\n**** () K-DEPOSIT STATEMENT OF SAVING ACCOUNT (WITH DETAIL)\\nRef. No. DD.048\\nN240202181301186589060/2567\\nAccount CHANG AN MEDICAL CO.,LTD.\\nPage 1/2 (0847)\\n129/28 อค.รัชดาออร์คิด ทาวเวอร์ ชั้น5 ซ.หัสดิเสวี ห้วยขวาง ห้วยขวาง กทม. 10310\\nDate\\nTime/\\nEff.Date\\nDescriptions\\nWithdrawal / Deposit\\nOutstanding\\nBalance\\n01-01-24\\nBeginning Balance\\n80,666.29\\n02-01-24 14:10 Transfer Withdrawal\\n02-01-24 14:26 Transfer Withdrawal\\n3,042.00 /\\n8,000.00/\\n03-01-24 16:59\\n03-01-24 17:58\\n03-01-24 18:00\\n04-01-24 11:28\\nTransfer Deposit\\nTransfer Withdrawal\\nTransfer Withdrawal\\n33,762.72\\n17,807.40 /\\n16.881.36/\\nTransfer Deposit\\n29.76\\n04-01-24 15:18 Transfer Deposit\\n1,080.393.60\\nธนาคารกสิกรไทย\\nFARKASIKORNBANK\\nAccount Number\\nReference Code\\n24020218130118658906\\nXXX-X-XX239-9\\nPeriod\\n01/01/2024 - 31/01/2024\\nOwner Branch\\nCentral Rama 9 Branch\\nENDING BALANCE\\n666,224.18\\nTOTAL WITHDRAWAL 46 ITEMS\\nTOTAL DEPOSIT 6 ITEMS\\n636,824.43\\n1,222,382.32\\nChannel\\nDetails\\n77,624.29 K PLUS SME\\n69,624.29 K PLUS SME\\n103,387.01 Internet/Mobile SCB\\n85,579.61 K PLUS SME\\n68,698.25 K PLUS SME\\n68,728.01 K BIZ\\nTo X4607 MS. SUPHAPHON THAM++\\nTo X4607 MS. SUPHAPHON THAM++\\nFrom SCB X9854 MR.ZHUANGWEI C++\\nTo SCB X8578 HUA SHENG N++\\nTo SCB X8578 HUA SHENG N++\\nFrom X2190 MRS. WANNA SAENGW++\\n1,149,121.61 Thanon Sri Nakharin Km Ref Code K0550738\\n05-01-24 09:03 Transfer Withdrawal\\n05-01-24 11:04 Transfer Deposit\\n1.414.00/\\n32,813.91\\n.9 Branch\\n1.147,707.61 K PLUS SME\\n1.180,521.52 Internet/Mobile KTB\\n1,178,521.52 K PLUS SME\\n1,173,521.52 K PLUS SME\\n1.150.241.52 K PLUS SME\\n1,148,727.52 K PLUS SME\\n1,145,727.52 K PLUS SME\\n1,144,713.52 K PLUS SME\\n1,128,306.52 K PLUS SME\\n1,094.106.52 K PLUS SME\\n1.091,106.52 K PLUS SME\\n1.090,092.52 K PLUS SME\\n1,081,592.52 K PLUS SME\\n1,051,592.52 K PLUS SME\\n1,051.182.56 K PLUS SME\\n1,046.182.56 K PLUS SME\\n996,182.56 K PLUS SME\\n988,682.56 K PLUS SME\\n974,327.56 K PLUS SME\\n970,167.56 K PLUS SME\\n968,055.56 K PLUS SME\\n965,455.56 K PLUS SME\\n959,883.02 K PLUS SME\\n957,208.02 K PLUS SME\\n886,918.02 K PLUS SME\\n816.628.02 K PLUS SME\\n05-01-24 13:24 Transfer Withdrawal\\n05-01-24 22:02 Transfer Withdrawal\\n2,000.00 /\\n5,000.00/\\n05-01-24 23:58\\n07-01-24 12:09\\n07-01-24 12:10\\n09-01-24 14:43\\n09-01-24 15:52\\nTransfer Withdrawal\\nTransfer Withdrawal\\nTransfer Withdrawal\\nTransfer Withdrawal\\nTransfer Withdrawal\\n23,280.00 4\\n1.514.00 /\\n3.000.00/\\n1,014.00 /\\n16,407.00 /\\n09-01-24 18:29\\n10-01-24 14:08\\nTransfer Withdrawal\\nTransfer Withdrawal\\n34,200.00/\\n3,000.00/\\n10-01-24 17:10 Transfer Withdrawal\\n11-01-24 16:39 Transfer Withdrawal\\n12-01-24 10:07 Transfer Withdrawal\\n12-01-24 13:38 Transfer Withdrawal\\n16-01-24 10:16 Transfer Withdrawal\\n16-01-24 16:39 Transfer Withdrawal\\n17-01-24 12:02 Transfer.Withdrawal\\n19-01-24 12:40 Transfer Withdrawal\\n19-01-24 16:17 Transfer Withdrawal\\n1.014.00 /\\n8,500.00 7\\n30,000.00\\n409.96/\\n5,000.00 /\\n50,000.00 /\\n7,500.00 /\\n14,355.00/\\n4,160.00\\n19-01-24 16:18 Transfer Withdrawal\\n19-01-24 16:19 Transfer Withdrawal\\n19-01-24 16:20\\n2,112.00\\n2,600,00\\nTransfer Withdrawal\\n5.572.54\\n19-01-24 16:22 Transfer Withdrawal\\n2,675.00\\n22-01-24\\n22-01-24\\n16:04 Transfer Withdrawal CAM001-24\\n16:04 Transfer Withdrawal CAM002-24\\n70,290.00\\n70,290.00 /\\n22-01-24 17:29 Transfer Withdrawal\\n16,500.00 /\\n22-01-24\\n19:06\\nTransfer Withdrawal\\n20,000.00 /\\n800.128.02 K PLUS SME\\n780,128.02 K PLUS SME\\nTo X4607 MS. SUPHAPHON THAM++\\nFrom KTB X4378 NAPHONDET\\nRAKBAMRU++\\nTo X0233 MR. VANCHAI GORSR++\\nTo X0233 MR. VANCHAI GORSR++\\nTo BBL X8702 CHANTIDA JERACHAIM++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo SCB X8578 HUA SHENG N++\\nTo BAY X0910 SIRINAKHONT++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo SCB X8578 HUA SHENG N++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo SCB X8066 BUNYARIT NA++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X9672 B.O.S.S AUDIT & AD++\\nTo X0567 HERRY INTERNATIONA++\\nTo X0567 HERRY INTERNATIONA++\\nTo X0274 MR. SURAT SRIP++\\nTo X4607 MS. SUPHAPHON THAM++\\nIssued by K BIZ\\nK-Contact Center 02-8888888\\nwww.kasikornbank.com\\n400/22 ถนนพหลโยธิน แขวงสามเสนใน เขตพญาไท กรุงเทพฯ 10400\\nX 2 + AREA HAHA 11 22 400/22 23 24 10400\\n400/22 Phahon Yothin Road, Sam Sen Nai Sub-District, Phaya Thai District, Bangkok 10400, Thailand.\\nเลขประจําตัวผู้เสียภาษีอากร 2559 Tax Payer ID 0107536000315\\nnza Registration No. 0107536000315\"],\"time\":6.216037750244141,\"iapp\":{\"page\":0,\"char\":4538}}', '2025-05-30 03:30:34'),
(5, 'iapp_doc', 'img-522134140-0001_0.jpg', '{\"pages\":[{\"page\":1,\"components\":[{\"text\":\"รายการเดินบัญชีเงินฝากออมทรัพย์ (มีรายละเอียด)\\nFREE 98 #RRARI (THAI) K-DEPOSIT STATEMENT OF SAVING ACCOUNT (WITH DETAIL\",\"bb_left\":146.98724365234375,\"bb_top\":169.25796508789062,\"bb_right\":957.5275268554688,\"bb_bottom\":272.70947265625,\"type\":\"CenTitle\"},{\"text\":\"KBPDF (FM001-V.6) 01/1A2-0 (05-19\\n03-01-24 16:59\\n03-01-24 17:58\\n03-01-24 18:00\\n04-01-24 11:28\\n04-01-24 15:18\\nTransfer Deposit\\nTransfer Withdrawal\\nTransfer Withdrawal\\nTransfer Deposit\\n33,762.72\\n17,807.40 /\\nTransfer Deposit\\n16.881.36/\\n29.76\\n1,080.393.60\\n05-01-24 09:03 Transfer Withdrawal\\n1.414.00/\\n05-01-24 11:04\\nTransfer Deposit\\n32,813.91\\n103.387.01 Internet/Mobile SCB\\n85,579.61 K PLUS SME\\n68,698.25 K PLUS SME\\n68,728.01 K BIZ\\nFrom SCB X9854 MR.ZHUANGWEI C\\nTo SCB X8578 HUA SHENG N++\\nTo SCB X8578 HUA SHENG N++\\nFrom X2190 MRS. WANNA SAENGW\\n1,149,121.61 Thanon Sri Nakharin Km Ref Code K0550738\\n.9 Branch\\n05-01-24 13:24 Transfer Withdrawal\\n05-01-24 22:02 Transfer Withdrawal\\n05-01-24 23:58 Transfer Withdrawal\\n07-01-24 12:09 Transfer Withdrawal\\n07-01-24 12:10 Transfer Withdrawal\\n09-01-24 14:43 Transfer Withdrawal\\n09-01-24 15:52 Transfer Withdrawal\\n09-01-24 18:29 Transfer Withdrawal\\n10-01-24 14:08\\n2,000.00 /\\n5,000.00/\\n23,280.00 4\\n1.514.00 /\\n3,000,00\\n1,014.00 /\\n16,407.00 /\\n34,200.00/\\nTransfer Withdrawal\\n3,000.00/\\n10-01-24 17:10 Transfer Withdrawal\\n11-01-24 16:39 Transfer Withdrawal\\n12-01-24 10:07 Transfer Withdrawal\\n12-01-24 13:38 Transfer Withdrawal\\n16-01-24 10:16 Transfer Withdrawal\\n16-01-24 16:39 Transfer Withdrawal\\n17-01-24 12:02 Transfer.Withdrawal\\n19-01-24 12:40 Transfer Withdrawal\\n19-01-24 16:17 Transfer Withdrawal\\n1.014.00/\\n8,500.00 /\\n30,000.00\\n409.96/\\n5,000.00 /\\n50,000.00 /\\n7,500.00 7\\n14,355.00 /\\n4,160,00\\n19-01-24 16:18 Transfer Withdrawal\\n2,112.00\\n19-01-24 16:19\\n19-01-24\\n19-01-24\\n22-01-24 16:04\\n16:22\\nTransfer Withdrawal\\n16:20 Transfer Withdrawal\\nTransfer Withdrawal\\n2,600,00\\n5.572.54\\n2,675.00 /\\nTransfer Withdrawal CAM001-24\\n22-01-24 16:04 Transfer Withdrawal CPM002-24\\n70,290.00\\n70,290.00 /\\n22-01-24\\n17:29\\nTransfer Withdrawal\\n16,500.00 /\\n22-01-24 19:06\\nTransfer Withdrawal\\n20,000.00 /\\n1,178,521.52 K PLUS SME\\n1,173,521.52 K PLUS SME\\n1.150.241.52 K PLUS SME\\n1,148,727.52 K PLUS SME\\n1,145,727.52 K PLUS SME\\n1,144,713.52 K PLUS SME\\n1,128,306.52 K PLUS SME\\n1,094.106.52 K PLUS SME\\n1.091,106.52 K PLUS SME\\n1.090,092.52 K PLUS SME\\n1,081,592.52 K PLUS SME\\n1,051,592.52 K PLUS SME\\n1,051.182.56 K PLUS SME\\n1,046.182.56 K PLUS SME\\n996,182.56 K PLUS SME\\n988,682.56 K PLUS SME\\n974,327.56 K PLUS SME\\n970,167.56 K PLUS SME\\n968,055.56 K PLUS SME\\n965.455.56 K PLUS SME\\n959,883.02 K PLUS SME\\n957,208.02 K PLUS SME\\n886,918.02 K PLUS SME\\n816.628.02 K PLUS SME\\n800.128.02 K PLUS SME\\n780,128.02 K PLUS SME\\n1.147,707.61 K PLUS SME\\n1.180,521.52 Internet/Mobile KTB\\nTo X4607 MS. SUPHAPHON THAM+\\nFrom KTB X4378 NAPHONDET\\nRAKBAMRU++\\nTo X0233 MR. VANCHAI GORSR++\\nTo X0233 MR. VANCHAI GORSR++\\nTo BBL X8702 CHANTIDA JERACHA\\nTo X4607 MS. SUPHAPHON THAM\\nTo GSB X8710 LAMYAI THEDTHO+\\nTo X4607 MS. SUPHAPHON THAM\\nTo SCB X8578 HUA SHENG N++\\nTo BAY X0910 SIRINAKHONT++\\nTo GSB X8710 LAMYAI THEDTHO+\\nTo X4607 MS. SUPHAPHON THAM-\\nTo GSB X8710 LAMYAI THEDTHO+\\nTo X4607 MS. SUPHAPHON THAM-\\nTo SCB X8578 HUA SHENG N++\\nTo X4607 MS. SUPHAPHON THAM\\nTo SCB X8066 BUNYARIT NA++\\nTo GSB X8710 LAMYAI THEDTHO+\\nTo X4607 MS. SUPHAPHON THAM\\nTo KTB X7355 ON-ANONG ACCOU\\nTo KTB X7355 ON-ANONG ACCOU\\nTo KTB X7355 ON-ANONG ACCOU\\nTo KTB X7355 ON-ANONG ACCOU\\nTo KTB X9672 B.O.S.S AUDIT & AD\\nTo X0567 HERRY INTERNATIONA+\\nTo X0567 HERRY INTERNATIONA+\\nTo X0274 MR. SURAT SRIP++\\nTo X4607 MS. SUPHAPHON THAM\\n400/22 ถนนพหลโยธิน แขวงสามเสนใน เขตพญาไท กรุงเทพ 10400\",\"bb_left\":109.01728820800781,\"bb_top\":781.2824096679688,\"bb_right\":1484.8817138671875,\"bb_bottom\":2118.9462890625,\"type\":\"TableLike\"},{\"text\":\"1.147,707.61 K PLUS SME\\n1.180,521.52 Internet/Mobile KTB\\n1,178,521.52 K PLUS SME\\n1,173,521.52 K PLUS SME\\n1.150.241.52 K PLUS SME\\n1,148,727.52 K PLUS SME\\n1,145,727.52 K PLUS SME\\n1,144,713.52 K PLUS SME\\n1,128,306.52 K PLUS SME\\n1,094,106.52 K PLUS SME\\n1.091.106.52 K PLUS SME\\n1.090,092.52 K PLUS SME\\n1,081,592.52 K PLUS SME\\n1,051,592.52 K PLUS SME\\n1,051.182.56 K PLUS SME\\n1,046.182.56 K PLUS SME\\n996,182.56 K PLUS SME\\n988,682.56 K PLUS SME\\n974,327.56 K PLUS SME\\n970,167.56 K PLUS SME\\n968.055.56 K PLUS SME\\n965.455.56 K PLUS SME\\n959,883.02 K PLUS SME\\n957,208.02 K PLUS SME\\n886,918.02 K PLUS SME\\n816.628.02 K PLUS SME\\n800.128.02 K PLUS SME\\n780,128.02 K PLUS SME\\nTo X4607 MS. SUPHAPHON THAM++\\nFrom KTB X4378 NAPHONDET\\nRAKBAMRU++\\nTo X0233 MR. VANCHAI GORSR++\\nTo X0233 MR. VANCHAI GORSR++\\nTo BBL X8702 CHANTIDA JERACHAIM++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo SCB X8578 HUA SHENG N++\\nTO BAY X0910 SIRINAKHONT++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo SCB X8578 HUA SHENG N++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo SCB X8066 BUNYARIT NA++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X9672 B.O.S.S AUDIT & AD++\\nTo X0567 HERRY INTERNATIONA++\\nTo X0567 HERRY INTERNATIONA++\\nTo X0274 MR. SURAT SRIP++\\nTo X4607 MS. SUPHAPHON THAM++\\n100.22 น ท โยธิน แขวงสามเสนใน เขตพญาไท กรุงเทพ 10400\",\"bb_left\":816.0609741210938,\"bb_top\":991.444580078125,\"bb_right\":1596.294189453125,\"bb_bottom\":2116.517822265625,\"type\":\"TableLike\"},{\"text\":\"drawal\\n1.414.00/\\n.9 Branch\\n1.147,707.61 K PLUS SME\\nosit\\n32,813.91\\n1.180,521.52 Internet/Mobile KTB\\ndrawal\\n2,000.00 /\\n1,178,521.52 K PLUS SME\\nhdrawal\\n5,000.00/\\n1,173,521.52 K PLUS SME\\ndrawal\\n23,280.00 4\\n1.150.241.52 K PLUS SME\\ndrawal\\n1.514.00/\\n1,148,727.52 K PLUS SME\\ndrawal\\n3,000.00\\n1,145,727.52 K PLUS SME\\ndrawal\\n1,014.00 /\\n1,144,713.52 K PLUS SME\\ndrawal\\n16,407.00 /\\n1,128,306.52 K PLUS SME\\ndrawal\\n34,200.00/\\n1,094.106.52 K PLUS SME\\ndrawal\\n3,000,00\\n1.091.106.52 K PLUS SME\\nhdrawal\\n1.014.00 /\\n1.090,092.52 K PLUS SME\\nhdrawal\\n8,500.00 /\\n1,081,592.52 K PLUS SME\\nhdrawal\\n30,000.00\\n1,051,592.52 K PLUS SME\\nhdrawal\\n409.96 /\\n1,051.182.56 K PLUS SME\\nhdrawal\\n5,000.00 /\\n1,046.182.56 K PLUS SME\\nhdrawal\\n50.000.00/\\n996,182.56 K PLUS SME\\nhdrawal\\n7,500.00\\n988,682.56 K PLUS SME\\nhdrawal\\n14,355.00\\n974,327.56 K PLUS SME\\nhdrawal\\n4,160.00 /\\n970,167.56 K PLUS SME\\nChdrawal\\n2,112.00\\n968,055.56 K PLUS SME\\nhdrawal\\n2,600,00\\n965.455.56 K PLUS SME\\nthdrawal\\n5.572.54 /\\n959,883.02 K PLUS SME\\nthdrawal\\n2,675.00 /\\n957,208.02 K PLUS SME\\nthdrawal CAM001-24 70,290.00\\n886,918.02 K PLUS SME\\nthdrawal CAM002-24 70,290.00/\\n816,628.02 K PLUS SME\\nthdrawal\\n16,500.00 /\\n800.128.02 K PLUS SME\\nthdrawal\\n20.000.00\\n780,128.02 K PLUS SME\",\"bb_left\":450.4767150878906,\"bb_top\":973.795166015625,\"bb_right\":1154.830810546875,\"bb_bottom\":2082.141845703125,\"type\":\"TableLike\"},{\"text\":\"Ref. No. DD.048: N240202181301186589060/2567\\nAccount CHANG AN MEDICAL CO.,LTD.\\nPage 1/2 (0847)\\n129/28 อส.รัชดาออร์คิด ทาวเวอร์ ชั้น5 ซ.หัสดิเสวี ห้วยขวาง ห้วยขวาง กทม. 10310\\nReference Code\\n24020218130118658906\\nAccount Number\\nXXX-X-XX239-9\\nPeriod\\n01/01/2024 - 31/01/2024\\nOwner Branch\\nCentral Rama 9 Branch\\nENDING BALANCE\\n666,224.18\\nTOTAL WITHDRAWAL 46 ITEMS\\n636,824.43\\nTOTAL DEPOSIT 6 ITEMS\\n1,222,382.32\\nDate\\nTime/\\nEff.Date\\nOutstanding\\nDescriptions\\nWithdrawal / Deposit\\nChannel\\nDetails\\nBalance\\n01-01-24\\nBeginning Balance\\n80,666.29\\n02-01-24 14:10 Transfer Withdrawal\\n02-01-24 14:26 Transfer Withdrawal\\n03-01-24 16:59 Transfer Deposit\\n03-01-24 17:58 Transfer Withdrawal\\n03-01-24 18:00 Transfer Withdrawal\\n3,042.00 /\\n8,000.00/\\n33,762.72\\n17.807.40/\\n16,881.36 /\\n04-01-24\\n04-01-24\\n11:28 Transfer Deposit\\n15:18 Transfer Deposit\\n29.76\\n1,080.393.60\\n77,624.29 K PLUS SME\\n69,624.29 K PLUS SME\\n103,387.01 Internet/Mobile SCB\\n85,579.61 K PLUS SME\\n68,698.25 K PLUS SME\\n68,728.01 K BIZ\\nTo X4607 MS. SUPHAPHON THAM++\\nTo X4607 MS. SUPHAPHON THAM++\\nFrom SCB X9854 MR.ZHUANGWEI C++\\nTo SCB X8578 HUA SHENG N++\\nTo SCB X8578 HUA SHENG N++\\nFrom X2190 MRS. WANNA SAENGW++\\n1,149,121.61 Thanon Sri Nakharin Km Ref Code K0550738\\n05-01-24 09:03 Transfer Withdrawal\\n1.414.00/\\n05-01-24 11:04\\nTransfer Deposit\\n32,813.91\\n05-01-24 13:24\\nTransfer Withdrawal\\n2,000.00 /\\n14:43\\n05-01-24 22:02\\n05-01-24 23:58 Transfer Withdrawal\\n07-01-24 12:09\\n07-01-24 12:10\\n09-01-24\\nTransfer Withdrawal\\n5,000.00/\\n23,280.00 7\\nTransfer Withdrawal\\nTransfer Withdrawal\\n1.514.00/\\n3.000.00/\\nTransfer Withdrawal\\n1,014.00 /\\n.9 Branch\\n1.147,707.61 K PLUS SME\\n1.180,521.52 Internet/Mobile KTB\\n1,178,521.52 K PLUS SME\\n1,173,521.52 K PLUS SME\\n1.150.241.52 K PLUS SME\\n1,148,727.52 K PLUS SME\\n1,145,727.52 K PLUS SME\\n1,144,713.52 K PLUS SME\\nTo X4607 MS. SUPHAPHON THAM++\\nFrom KTB X4378 NAPHONDET\\nRAKBAMRU++\\nTo X0233 MR. VANCHAI GORSR++\\nTo X0233 MR. VANCHAI GORSR++\\nTo BBL X8702 CHANTIDA JERACHAIM++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\",\"bb_left\":134.64019775390625,\"bb_top\":248.34841918945312,\"bb_right\":1584.68359375,\"bb_bottom\":1321.8394775390625,\"type\":\"TableLike\"},{\"text\":\"KBPDF (FM001-V.6) 01/1A2-0 (05-19\",\"bb_left\":129.7980499267578,\"bb_top\":1847.908203125,\"bb_right\":175.3034210205078,\"bb_bottom\":2094.56884765625,\"type\":\"CenTitle\"},{\"text\":\"Ref. No. DD.048: N240202181301186589060/256\",\"bb_left\":150.20700073242188,\"bb_top\":274.2360534667969,\"bb_right\":576.061279296875,\"bb_bottom\":315.9581298828125,\"type\":\"Text\"},{\"text\":\"04-01-24 11:28 Transfer Deposit\\n04-01-24 15:18 Transfer Deposit\\n05-01-24 09:03 Transfer Withdrawal\\n05-01-24 11:04 Transfer Deposit\\n05-01-24 13:24 Transfer Withdrawal\\n05-01-24 22:02 Transfer Withdrawal\\n05-01-24 23:58 Transfer Withdrawal\\n07-01-24 12:09 Transfer Withdrawal\\n07-01-24 12:10 Transfer Withdrawal\\n09-01-24 14:43 Transfer Withdrawal\\n09-01-24 15:52 Transfer Withdrawal\\n09-01-24 18:29 Transfer Withdrawal\\n10-01-24 14:08 Transfer Withdrawal\\n10-01-24 17:10 Transfer Withdrawal\\n11-01-24 16:39 Transfer Withdrawal\\n12-01-24 10:07 Transfer Withdrawal\\n12-01-24 13:38 Transfer Withdrawal\\n16-01-24 10:16 Transfer Withdrawal\\n16-01-24 16:39 Transfer Withdrawal\\n17-01-24 12:02 Transfer.Withdrawal\\n19-01-24 12:40 Transfer Withdrawal\\n19-01-24 16:17 Transfer Withdrawal\\n19-01-24 16:18 Transfer Withdrawal\\n19-01-24 16:19 Transfer Withdrawal\\n19-01-24 16:20 Transfer Withdrawal\\n19-01-24 16:22 Transfer Withdrawal\\n22-01-24 16:04 Transfer Withdrawal CAM\\n22-01-24 16:04 Transfer Withdrawal CAC\\n22-01-24 17:29 Transfer Withdrawal\\n22-01-24 19:06 Transfer Withdrawal\",\"bb_left\":158.06129455566406,\"bb_top\":893.3644409179688,\"bb_right\":571.0953369140625,\"bb_bottom\":2076.9814453125,\"type\":\"TableLike\"},{\"text\":\"รายการเดนบอล ฝากออมทรพย (มรายละเอียด)\\n***** (0) K-DEPOSIT STATEMENT OF SAVING ACCOUNT (WITH DETAIL)\\nRef. No. DD.048: N240202181301186589060/2567\\nAccount CHANG AN MEDICAL CO.,LTD.\\nPage 1/2 (0847)\\n129/28 อส.รัชดาออร์คิด ทาวเวอร์ ชั้น5 ซ.หัสดิเสวี ห้วยขวาง ห้วยขวาง กทม. 10310\\nKASIKORNBANK\\nReference Code\\n24020218130118658906\\nAccount Number\\nXXX-X-XX239-9\\nPeriod\\n01/01/2024- 31/01/2024\\nOwner Branch\\nCentral Rama 9 Branch\\nENDING BALANCE\\n666,224.18\\nTOTAL WITHDRAWAL 46 ITEMS\\n636,824.43\\n1,222,382.32\\nTOTAL DEPOSIT 6 ITEMS\\nDate\\nTime/\\nEff.Date\\nDescriptions\\nWithdrawal / Deposit\\nOutstanding\\nBalance\\nChannel\\nDetails\\n01-01-24\\n02-01-24 14:10\\n02-01-24 14:26\\n03-01-24 16:59\\n03-01-24 17:58\\nBeginning Balance\\nTransfer Withdrawal\\nTransfer Withdrawal\\nTransfer Deposit\\nTransfer Withdrawal\\n80,666.29\\n3,042.00 /\\n8,000.00/\\n33,762.72\\n17,807.40 /\\n03-01-24 18:00\\nTransfer Withdrawal\\n16.881.36 /\\n68,698.25 K PLUS SME\\n04-01-24 11:28\\nTransfer Deposit\\n29.76\\n04-01-24 15:18 Transfer Deposit\\n1,080,393.60\\n77,624.29 K PLUS SME\\n69.624.29 K PLUS SME\\n103,387.01 Internet/Mobile SCB\\n85,579.61 K PLUS SME\\n68,728.01 K BIZ\\nTo X4607 MS. SUPHAPHON THAM++\\nTo X4607 MS. SUPHAPHON THAM++\\nFrom SCB X9854 MR.ZHUANGWEI C++\\nTo SCB X8578 HUA SHENG N++\\nTo SCB X8578 HUA SHENG N++\\n. From X2190 MRS. WANNA SAENGW++\\n1,149,121.61 Thanon Sri Nakharin Km Ref Code K0550738\\n05-01-24 09:03\\n05-01-24 11:04\\nTransfer Withdrawal\\nTransfer Deposit\\n1.414.00/\\n32,813.91\\n05-01-24 13:24\\n05-01-24 22:02\\nTransfer Withdrawal\\nTransfer Withdrawal\\n2,000.00 /\\n5,000.00/\\n.9 Branch\\n1.147,707.61 K PLUS SME\\n1.180,521.52 Internet/Mobile KTB\\n1,178,521.52 K PLUS SME\\n1,173,521.52 K PLUS SME\\nTo X4607 MS. SUPHAPHON THAM++\\nFrom KTB X4378 NAPHONDET\\nRAKBAMRU++\\nTo X0233 MR. VANCHAI GORSR++\\nTo X0233 MR. VANCHAI GORSR++\",\"bb_left\":141.2190704345703,\"bb_top\":201.0081024169922,\"bb_right\":1654,\"bb_bottom\":1174.719970703125,\"type\":\"Figure\"}]}],\"time\":10.723115921020508,\"iapp\":{\"page\":1,\"char\":11076}}', '2025-05-30 03:40:58'),
(6, 'iapp_doc', 'Screenshot_20250530_132705_Gallery.jpg', '{\"text\":[\"Detalls\\nTo X4607 MS. SUPHAPHON THAM++\\nTo X4607 MS. SUPHAPHON THAM++\\nFrom SCB X9854 MR.ZHUANGWEI C++\\nTo SCB X8578 HUA SHENG N++\\nTo SCB X8578 HUA SHENG N++\\nFrom X2190 MRS. WANNA SAENGW++\\nRef Code K0550738\\nTo X4607 MS. SUPHAPHON THAM++\\nFrom KTB X4378 NAPHONDET\\nRAKBAMRU++\\nTo X0233 MR. VANCHAI GORSR++\\nTo X0233 MR. VANCHAI GORSR++\\nTo BBL X8702 CHANTIDA JERACHAIM++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo SCB X8578 HUA SHENG N++\\nTO BAY X0910 SIRINAKHONT++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo SCB X8578 HUA SHENG N++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo SCB X8066 BUNYARIT NA++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X7355 ON-ANONG ACCOUNTIN++\\nTo KTB X9672 B.O.S.S AUDIT & AD++\\nTo X0567 HERRY INTERNATIONA++\\nTo X0567 HERRY INTERNATIONA++\\nTo X0274 MR. SURAT SRIP++\\nTo X4607 MS. SUPHAPHON THAM++\"],\"time\":0.5805425643920898,\"iapp\":{\"page\":0,\"char\":1054}}', '2025-05-30 06:27:24'),
(7, 'iapp_doc', 'Screenshot_20250530_145006_Gallery.jpg', '{\"text\":[\"Details\\nTo X4607 MS. SUPHAPHON THAM++\\nTO BANK MANDIRI (PERSERO), PT X0011\\nPT. EFATA MAKMUR M++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo SCB X8066 BUNYARIT NA++\\nTo BAY X0910 SIRINAKHONT++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo X0567 HERRY INTERNATIONA++\\nFrom KTB X9049 MRS. ANGKANA KONGS+\\nFrom X7447 PANDA PHUKET CINIC++\\nTo BBL X4969 MR ZHUANGWEI C++\\nTo BBL X4969 MR ZHUANGWEI C++\\nTo SCB X8578 HUA SHENG N++\\nTo SCB X8578 HUA SHENG N++\\nTo SCB X1962 SIRIWAN PHY++\\nTo SCB X5876 LALITA INTA++\\nTo KTB X9319 MR.SANGPOP NIYOMNA++\\nTo SCB X8427 WANTIDA JAN++\"],\"time\":1.2330026626586914,\"iapp\":{\"page\":0,\"char\":534}}', '2025-05-30 07:50:21'),
(8, 'iapp_doc', 'img-405114508-0001.jpg', '{\"text\":[\"รายละเอียด\\nwwwwww\\nโอนไป X4607 น.ส. สุภาภรณ์ ธรรม++\\nโอนไป X4607 น.ส. สุภาภรณ์ ธรรม++\\nโอนไป SCB X8066 นาย บุญญฤทธิ์ นาค ++\\nจาก KTB X4378 NAPHONDET RAKBAMRU\\n++\\nโอนไป KTB X1638 นายชนัญธร สมิติ ++\\nโอนไป SCB X8578 บริษัท หาเฉิง เน++\\nโฉนไป BBL X4969 MR ZHUANGWEI C++\\nโอนไป KTB X9664 บจ. เนส คอร์ปอเรชั\\nค่าธรรมเนียมหนังสือยืนยันยอดธนาคาร-ลูกค้า\\nทั่วไป\\nโอนไป GSB X8710 นางลำใย เทศ ++\\nจาก X431 นาง วรรธนา แสน ++\\nโอนไป SCB X4061 นาย จวงเวย 1\\nโอนไป BBL X4969 MR ZHUANGWEI C++\\nโอนไป BBL, X4969 MR ZHUANGWE! C++\\nโอนไป X4607 น.ส. สุภาภรณ์ ธรรม++\\nโอนไป X4607 น.ส. สุภาภรณ์ ธรรม++\\nโอนไป GSB X8710 นาง ผ้าใย เทศท++\\nโอนไป SCB X8066 นาย บุญญฤทธิ์ นาค ++\\nโอนไป GSB X8710 นาง ลำไย เทศท++\\nTrade Ref no. OR24021600002763\\nโอนไป BAY X0910 หจก. สิรินครขนสงส++\\nโอนไป KTB X7355 บจ.สํานักงานอรอนงค์++\\nโอนไป KTB X7355 บจ.สานักงานอรอนงค์++\\nโอนไป KTB X9672 บจ. บี.โอ.เอส.เอส.++\\nโอนไป KTB X7355 บจ.สำนักงานตรอนงค์\\nโอนไป SCB X0673 นาย ทรัพย์สิน จันท++\\nโอนไป GSB X8710 นาง ลำไย เทศท++\\nโอนไป X0567 บจก. เหอ อินเตอ++\\nA\\nโอนไป GSB X8710 นาง ลำใย เทศท++\\nโอนไป GSB X8710 นาง ลำไย เทศท++\\nโอนไป GSB X8710 นาง ลำใย เทศท++\\nโอนไป KTB X5077 นาย สมบุญ ตา++\\nจาก X7447 บจก. แพนตา ภูเก็ต++\\nโอนไป X0233 นาย วันชัย กอศรี++\"],\"time\":2.557687997817993,\"iapp\":{\"page\":0,\"char\":1168}}', '2025-05-30 08:21:14'),
(9, 'iapp_doc', 'Screenshot_20250530_155654_Gallery.jpg', '{\"text\":[\"Details\\nTo SCB X8678 HUA SHENG N++\\nTo SCB X4C61 CAI ZHUANGW++\\nTo X0599 MR. ZHUANGWEI C+\\nTo X4607 MS. SUPHAPHON THAM\\nTo GSB K8710 LAMYAI THEOTHC++\\nTo KTB X6077 MR. SOMBOON TAS-+\\nTo GSB X8710 LAMYAI THEDTHC++\\nFrom X0599 MR. ZHUANGWEI C++\\nTo X5773 MP. Samaur Thickat+\\nFrom KTB X4378 NAPHONDET\\nRAKBAMRU++\\nTo X4607 MS. SUPHAPHON THAM++\\nTo BAY X0910 SIRINAKHONT++\\nFrem X9340 HERRY LOGISTICS CO++\\nTo SCB X8C86 BUNYARIT NA++\\nTo GSB X8710 LAMYAI THEDTHC++\\nTo KTB X9319 MR.SANGPOP NIYOMNA-+\\nTO SCB X1962 SIRIWAN PHY++\\nTo SCB X5876 LALITA INTA--\\nTo SCB X8578 HUA SHENG N++\\nTo G3B X8710 LAMYAI THEOTHC\\nTO BAY X0010 SIRINAKHONT++\\nTo GSB X2710 LAMYAI THEDTHC++\\nTO BELX7415 MR NATTAW IT ANGKAI\\nTo BBL X4959 MR ZHUANGWEI C++\\nFrem X0509 MR. ZHUANGWEIC\\nTo X0567 HERRY INTERNATIONA++\\nTo X4807 MS. SUFI IAPLION THAM++\\nTo SCB XACRA BUNYARIT NA++\\nTo GSB X8710 LAMYAI THEDTHC++\\nTo GSB X8710 LAMYAI THEDTHO++\\nTo SCB X2474 SMAPGRN CHA++\\nTo GSB Xe710 Lamyai Thedino\\nFrom X0590 MR. ZHUANGWEI C++\\nTo KTB X7356 ON-ANONG ACCOUNTIN++\\nTo KTB X9872 BOSS AUDIT & AD++\"],\"time\":0.7590360641479492,\"iapp\":{\"page\":0,\"char\":1033}}', '2025-05-30 08:57:11'),
(10, 'iapp_doc', 'Screenshot_20250530_160711_Gallery.jpg', '{\"text\":[\"Details\\nTo KIB X7355 ON-ANONG ACCOUNTIN+\\nTo BBL X4969 MR ZHUANGWEI C++\\nFrom X0599 MR. ZHUANGWEI C++\\nTo KTB X9319 MR.SANGPOP NIYOMNA++\\nTo SCB X1862 SIRIWAN PHY++\\nTo SCB X8427 WANTIDA JAN\\nTo SCB X5876 LAUTA INTA++\\nFrom X7447 PANDA PHUKET CINIC++\\nFrem X7447 PANDA PHUKET CINIC++\\nFrce SCB X4484 นาง อังคณา กองส\"],\"time\":2.247845411300659,\"iapp\":{\"page\":0,\"char\":306}}', '2025-05-30 09:07:40'),
(11, 'iapp_doc', 'Screenshot_20250530_162344_Gallery.jpg', '{\"text\":[\"รายละเอียด\\nโอนไป X0567 บจก. เหอ อินเตอ++\\nโอนไป X4607 น.ส. สุภาภรณ์ ธรรม++\\nโอนไป SCB X4061 นาย จวงเวย ไม่\\nจาก X4311 นาง วรรณา แสน ++\\nจาก KTB X4378 NAPHONDET RAKBAMRU\\n++\\nโอนไป SCB X8427 นางสาว วรรธิดา จัน++\\nโอนไป SCB X5876 นางสาว ลลิตา อินต\\nโอนไป X4607 น.ส. สุภาภรณ์ ธรรม++\\nTrade Ref no. IR24310538\\nรหัสอ้างอิง K0657512\\nโอนไป X0599 MR. ZHUANGWEI C++\\nโอนไป X0599 MR. ZHUANGWEI C++\\nโอนไป X0599 MR. ZHUANGWEI C++\\nโอนไป KTB X7355 บจ.สำนักงานอรอนงค์\\nโอนไป KTB X7355 บจ. สำนักงานอรอนงค์++\\nโอนไป KTB X9672 บจ. บี.โอ.เอส.เอส.++\\nโยนไป KTB X9664 บจ. เนส คอร์ปอเรช\\nโอนไป SCB X8578 บริษัท หวาเฉิง เน\\nโอนไป SCB X8578 บริษัท หวาเพิ่ง เน\\nโอนไป SCB X8578 บริษัท หวาเฉิง เน\\nโอนไป พร้อมเพย์ X7828 นาย พัลลภ ป้องก++\\nโอนไป X0599 MR. ZHUANGWEI C++\\nโอนไป X0599 MR. ZHUANGWEI C++\\nโอนไป KTB X0533 นาย แจ็ค สามท++\\nจาก KTB X9049 MRS. ANGKANA KONGSH\\nโอนไป KTB X9319 นายแสงภพ นิยมในธรรม\\nโอนไป SCB X1962 นางสาว ศิริวรรณ พย++\\nโอนไป SCB X8427 นางสาว วรรธิดา จัน++\\nโอนไป SCB X5876 นางสาว ลลิตา อิน++\"],\"time\":0.5353713035583496,\"iapp\":{\"page\":0,\"char\":965}}', '2025-05-30 09:24:37'),
(12, 'iapp_doc', 'à¹à¸à¸·à¸­à¸5text.png', '{\"text\":[\"รายละเอียด\\nHin X74417 บจก. แพนด้าภูเก็ต++\\nโอนไป GSB X8710 นาง สาย เทคท++\\nโอนไป GSB X8710 นางลำไย เทศ++\\nจาก X0599 MR. ZHUANGWEI CHE\\nโยนไป KTB X0538 นาย แจ๊ค ตามท++\\nโอนไป X5773 นาย เสมอ ทิศกระไร\\nโยนไป BBL X490 MF ZHUANGWEI CL\\nโอนไป X4607 น.ส. สุภาภรณ์ ธรรม++\\nจาก X9340 บจก. เทอลี่ โลจิสต\\nจาก KTB X4378 NAPHONDET RAKBAMRU\\nโยมไป UOBT X3375 บาท, นางนั้น เมดิค++\\nโอนไป UOBT X7000 บจก. ฉางอัน เมดิ 44\\nโยนไป KTH X8373 บริษัท การบัญชี ++\\nโยนไป KTB X1950 บริษัท ไทย แทช แล+\\nโยนไป SCB X8578 บริษัท พราเนื้อ เบอะ\\nไมไป SCB X8578 บริษัท ว่าเฉิง เนอะ\\nโยนไป SCB X8578 บริษัท หนาเฉิง เบอร\\nโอนไป X5773 นาย เสมอ ทิศกระโดด\\nจาก X06599 MR. ZHUANGWEI CHE\\nโยนไป KTH X0833 นาย แจ็ค ถามท++\\nson KTB X7249 SUMANA SAE-HE++\\nจาก X7281 น.ส. รุ่งรวีน ชุม++\\nจาก BBL X3645 CHAO LIMANANTRAK++\\nโยนไป BBL X4989 บริษัท หมั่น เท่อ ++\\nโอนไป GSB X8710 นาง ลำใย เทศท++\\nin KTB X7033 NAPAPORN KITTIPATT++\\nจาก BBL X3845 CHAO LIMANANTRAK ++\\nโอนไป X5773 นาย เกมอ ทิศกระโจ\\nโอนไป SCH XBO66 นาย บุญญฤทธิ์ นาคเธอ\\nจาก X0590 MR. ZHUANGWEI CLA\\nโยนไป KTB X0533 นาย แนท++\\nโยนไป GSB X8710 นาง ลำไย เทคท+-\\nโอนไป KTB X7365 บจ. สำนักงานบรอนงค์\\nโกนไป KTB X0672 บจ. บี.ไอ.เอส.เอส.++\\nโยนไป KTB X7255 บ. านักงาน\\nรอนงค\"],\"time\":1.1867022514343262,\"iapp\":{\"page\":0,\"char\":1152}}', '2025-05-30 09:31:42'),
(13, 'iapp_doc', '0502text.png', '{\"text\":[\"รายละเอียด\\nโอนไป X4607 น.ส. สุภาภรณ์ ธรรมศ\\nโอนไป BAY X0910 หจก. สิรินครขนส่งสาร\\nจาก X750M น.ส. ชญาเกษ ตระกูล++\\nจาก: BAY XA4718 NATCHAYA SOHE\\nจาก X5145 น.ส. ณภัทชา ธีรพร ++\\nจาก X5345 น.ส. ณภัทชา ธีรพ\\nจาก X7447 บจก. แพนตา ภูเก็ตรา\\nโอนไป X4607 น.ส. สุภากรณ์ ธรรม\\nโอนไป X1497 บจก. ไทเกษตรชิปปิ\\nจาก X7290 นาย แจ็ค พามท\\nโยนโป KTB X7043 น.ส.นพมาศ สหเกียรต++\\nNan KTB X4378 NAPHONDET RAKBAMRU\\nจาก X7281 น.ส. รุ่งรวิน ชุม\\nจาก SCB X1106 บริษัท ซีลลิ่ง วิ\\nจาก X3037 น.ส. ณัฐ แขไข\\nจาก BAY X7345 YAOWARAT Y++\\nจาก SCB X5980 นางสาว ชญานิน งามและ\\nจาก 20538 MR. ZHUANGWEI C++\\n4 ร ส าง : K0657512\\nจาก 855145 น.ส. ณภัทฯ ธีรพร\\nจาก KTB X9049 MRS. ANGKANA KONGSHE\\nจาก SCB X7566 นางสาว ธวัลรัตน์ 1944\\nwin TTB X8589 MISS PARADI SANGVA++\\nโยนไป LOST X3575 บจก. ทาง น เมดิครา\\nจาก X1452 น.ส. นภษร แสงศิวะ\\nvin BBL X7594 MISS CHOLATHIP LAU++\\n- ไขมไป KTB X9319 นายแสงภพ นิยมในธรร\\nโยนไป SCB X1002 นางสาว ศิริวรรณ พย.\\nโอนไป SCB X8427 นางสาว วรรธิดา จีน+\\nโยนไป SCB X5876 นางสาว สลีกา อินตรง\\nโอนไป X2163 นาย ทรงชัย โรจน์กิจ\\nจาก X2153 นาย ทรงชัย โรจน์กิ\\nโยนไป X2163 นาย ทรงชัย โรจน์กิ...\\nLee Yoood\"],\"time\":2.0915746688842773,\"iapp\":{\"page\":0,\"char\":1060}}', '2025-05-30 09:44:04'),
(14, 'iapp_doc', '20250602_090256.jpg', '{\"text\":[\"ชื่อบริษัท/ห้างฯ\\nบริษัท ไอซี เว็บ จำกัด\\nบริษัท ลีฟวิ่ง เทค อินเตอร์เนชั่นแนล จำกัด\\nบริษัท โปรเจค ไลท์ติ้งดีไซน์ จำกัด\\nบริษัท ไทย แทคซ์ แอนด์ ลอว์ จำกัด\\nบริษัท เพิ่มทรัพย์ พัฒนาบ้านและที่ดิน จำกัด\\nบริษัท ฟีนิกซ์ รับเบอร์ และ ซิลิโคน จำกัด\\nบริษัท เยส อิท สมาร์ท จำกัด\\nห้างหุ้นส่วนจำกัด เค.ดี. อิมปอร์ต\\nบริษัท โคลด์เม้าน์เท่น จํากัด\\nบริษัท เจ้าพระยาริเวอร์วิว จำกัด\\nบริษัท บ้านเจ้าพระยาพร็อพเพอร์ตี้ จำกัด\\nบริษัท นิวสเปซ อินเตอร์เนชั่นแนล เทรดดิ้ง จำ\\nบริษัท เซ็นทรัล โลจิสติกส์ จำกัด\\nบริษัท ถัง หมิง กรีน เฮลท์ จำกัด\\nบริษัท หลง จำกัด\\nสมาคมการค้าภาคตะวันตกเฉียงเหนือจีนไทย\\nบริษัท เฉิง ซิน คอมเมอร์เชียล จํากัด (เดิมชื่อแม่\\nบริษัท ต้นเครื่อง (1991) จำกัด\\nบริษัท ทีสปูน จำกัด\\nบริษัท รุ่งอรุณเคหะภัณฑ์ จำกัด\\nบริษัท นายเสริญ ดีไซนน์ จำกัด\\nบริษัท สำนักงานอรอนงค์การบัญชีและสอบบั\\nบริษัท การบัญชี อิเล็กทรอนิกส์ จำกัด\\nบริษัท เนส คอร์ปอเรชั่น (ประเทศไทย) จำกัด\\nบริษัท บี.โอ.เอส.เอส. ออดิท แอนด์ แอดไวเซอ\\nบริษัท เอเอพลัส ฟู้ดแอนด์เบเวอเรจ จำกัด\\nบริษัท หวาเฉิง เนเจอร์เวิลด์ จำกัด\\nสมาคมไทย - จีน พัฒนาการแพทย์แผนจีน\\nบริษัท ฉางอัน เมดิคอล จํากัด\\nบริษัท แอล แอนด์ พี คอนซัลติ้ง จำกัด\\nบริษัท ฟอร์เอฟเวอร์ อินเตอร์เนชั่นแนล (ไทยแ\\nบริษัท อีโค่ คัลเชอร์รัล แอสโซซิเอชั่น (ไทยแล\\nบริษัท ฟรี โฮลดิ้ง กรุ๊ป (ไทยแลนด์) จำกัด\\nบริษัท หลานรุย โฟโต้อิเล็กทริค กรุ๊ป (ไทยแล\\nบริษัท จาได้ อินเตอร์เนชั่นแนล อ๊อคชั่น จำกัด\"],\"time\":1.5070796012878418,\"iapp\":{\"page\":0,\"char\":1289}}', '2025-06-02 02:04:18'),
(15, 'iapp_doc', 'S__1à¸£à¸«à¸±à¸ªà¸¥à¸¹à¸à¸à¹à¸².jpg', '{\"text\":[\"บปิดงบ\\nรหัสลูกค้า\\nลำดั\\n(ทั้งห\\nาม\\nOT\\n1\\nคม\\nOT\\nban 2\\nายน\\nOT\\n3\\nจิกายน\\nOA\\nPD\\n5\\n20\\nOT\\nOT\\nOT\\n8\\nco\\nอม\\nST\\n9\\nJP\\n10\\nJP\\nVi\\nAN\\n12\\n13\\nAN\\n14\\n3 | Z | Z\\nAN\\nAN\\n11\\nAN\\n16\\nMA\\n11\\nTK\\n18\\nTK\\n19\\nPP\\n20\\nPP\\n21\\nOA\\n22\\nOA\\n23\\nOA\\n24\\nOA\\n25\\nOA\\n26\\nCH\\n✓ 2\\n27\\nCH\\n28\\n28\\nCH\\n29\\nCH\\n30\\nSK\\n31\\nSK\\n32\\nSK\\n33\\nSK\\n34\\nSK\\n35\"],\"time\":1.2100107669830322,\"iapp\":{\"page\":0,\"char\":271}}', '2025-06-02 02:27:23'),
(16, 'iapp_doc', 'S__1à¸à¸£à¸´à¸©à¸±à¸.jpg', '{\"text\":[\"ชื่อบริษัท/ห้าง\\nบริษัท ไอซีเว็บ จำกัด\\nบริษัท ลีฟวิ่ง เทค อินเตอร์เนชั่นแนล จำกัด\\nบริษัท โปรเจค ไลท์ติ้งดีไซน์ จำกัด\\nบริษัท ไทย แทคซ์ แอนด์ ลอว์ จำกัด\\nบริษัท เพิ่มทรัพย์ พัฒนาบ้านและที่ดิน จำกัด\\nบริษัท ฟีนิกซ์ รับเบอร์ และ ซิลิโคน จำกัด\\nบริษัท เยส อิท สมาร์ท จำกัด\\nห้างหุ้นส่วนจํากัด เค.ดี. อิมปอร์ต\\nบริษัท โคลด์เม้าน์เท่น จำกัด\\nบริษัท เจ้าพระยาริเวอร์ วิว จำกัด\\nบริษัท บ้านเจ้าพระยาพร็อพเพอร์ตี้ จำกัด\\nบริษัท นิวสเปซ์ อินเตอร์เนชั่นแนล เทรดดิ้ง จำ\\nบริษัท เซ็นทรัล โลจิสติกส์ จำกัด\\nบริษัท ถัง หมิง กรีน เฮลท์ จำกัด\\nบริษัท\\nหลัง\\nจำกัด\\nสมาคมการค้าภาคตะวันตกเฉียงเหนือจีนไทย\\nบริษัท เฉิง ซิน คอมเมอร์เชียล จำกัด (เดิมชื่อแม่\\nบริษัท ต้นเครื่อง (1991) จำกัด\\nบริษัท ทีสปูน จำกัด\\nบริษัท รุ่งอรุณเคหะภัณฑ์ จำกัด\\nบริษัท นายเสริญ ดีไซนน์ จำกัด\\nบริษัท สํานักงานอรอนงค์การบัญชีและสอบบั\\nบริษัท การบัญชี อิเล็กทรอนิกส์ จำกัด\\nบริษัท เนส คอร์ปอเรชั่น (ประเทศไทย) จำกัด\\nบริษัท บี.โอ.เอส.เอส. ออดิท แอนด์ แอดไวเซอ\\nบริษัท เอเอพลัส ฟู้ดแอนด์เบเวอเรจ จํากัด\\nบริษัท หวาเฉิง เนเจอร์เวิลด์ จํากัด\\nสมาคมไทย – จีน พัฒนาการแพทย์แผนจีน\\nบริษัท ฉางอัน เมดิคอล จำกัด\\nบริษัท แอล แอนด์ พี คอนซัลติ้ง จำกัด\\nบริษัท ฟอร์เอฟเวอร์ อินเตอร์เนชั่นแนล (ไทย\\nบริษัท อีโค่ คัลเชอร์รัล แอสโซซิเอชั่น (ไทยแล\\nบริษัท ฟรี โฮลดิ้ง กรุ๊ป (ไทยแลนด์) จำกัด\\nบริษัท หลานรุย โฟโตอิเล็กทริค กรุ๊ป (ไทยแล\\nบริษัท จาไม้ อินเตอร์เนชั่นแนล อ๊อคชั่น จำกัด\"],\"time\":1.2084622383117676,\"iapp\":{\"page\":0,\"char\":1289}}', '2025-06-02 02:28:59'),
(17, 'iapp_doc', 'S__2à¸à¸£à¸´à¸©à¸±à¸.jpg', '{\"text\":[\"ชื่อบริษัท/ห้าง\\nบริษัท ไอ.เอ.เอช.พี. จำกัด\\nบริษัท รอยัล เทียนหมิน วิทยาศาสตร์การเกษต\\nบริษัท พี.ดี. บ้านและที่ดิน จำกัด\\nบริษัท รวมทรัพย์ บ้านและที่ดิน จำกัด\\nบริษัท ตวงทรัพย์ บ้านและที่ดิน จำกัด\\nบริษัท นรารัตน์ แลนด์ จำกัด\\nบริษัท นรารัตน์ บิซ จำกัด\\nบริษัท นรารัตน์ (ไทยแลนด์) จำกัด\\nบริษัท เอ็นพีดี แลนด์ จำกัด\\nบริษัท เอ็น.พี. โปร จำกัด\\nบริษัท พิพัฒนาการ จำกัด\\nบริษัท ปิยารมณ์ดีเวลลอปเม้นท์ จำกัด\\nบริษัท เนื้อทอง ดีเวลลอปเม้นท์ จำกัด\\nบริษัท พันธุ์ดี พัฒนาบ้านและที่ดิน จำกัด\\nบริษัท ภูพิพัฒน์ จํากัด\\nบริษัท พี พี ดี คอร์ปอเรชั่น จำกัด\\nบริษัท กู๊ดไลฟ์ บิซิเนส จำกัด\\nบริษัท พันธุ์ดีโซลูชั่น จํากัด\\nบริษัท พิพัฒน์ชล จำกัด\\nบริษัท พันธุ์ดี รุ่งเรือง จำกัด\\n1\\nบริษัท พี พี แพลนเนต จำกัด\\nบริษัท เอ๊าท์เลท ชอป บาย กฤษณ์ จำกัด\\nบริษัท ทีเอ็มที พร็อพเพอร์ตี้ กรุ๊ป จำกัด\\nห้างหุ้นส่วนจํากัด แปลงใหญ่ข้าวสีมงคล\\nบริษัท ทัศพล เอ็นเตอร์ไพรส์ จำกัด\\nบริษัท รุ่งอรุณ แมนชั่น จำกัด\\nบริษัท จัตุรัส ดีซายน์ จำกัด\\nบริษัท ดี คอมพิวเตอร์ ซิสเต็มส์ จำกัด\\nบริษัท อีซี่ สเปซ จำกัด (เดิมชื่อ บจก.ที พาร์ค)\\nบริษัท เทคนิควิทยา จำกัด\\nบริษัท นครหลวงเอสเตท จำกัด\\nบริษัท เบสท์ อิควิปเม้นท์ เซอร์วิส (ประเทศไท\\nบริษัท พี. คอมมอนเวลธ์ จำกัด\\nบริษัท แพรว 888 จำกัด\\nบริษัท สยามกิจ สตีล จำกัด\"],\"time\":1.4212098121643066,\"iapp\":{\"page\":0,\"char\":1145}}', '2025-06-02 02:31:01'),
(18, 'iapp_doc', 'S__3.jpg', '{\"text\":[\"ชื่อบริษัท/ห้างฯ\\nบริษัท เอส เจเจ เอ็ม ดี จำกัด\\nบริษัท ทวีโชค เทรดดิ้ง จำกัด\\nบริษัท ศูนย์แดด-แคมทันตกรรมทรีเอส จำกัด\\nบริษัท โอเวอร์แลพ อาคิเทค สตูดิโอ จำกัด\\nบริษัท ชุ ชา คอมมอนเวลธ์ จำกัด\\nบริษัท เอส.เค.เอวี, ดีไซน์ จำกัด\\nบริษัท ทีไนน์ สตูดิโอ จำกัด\\nบริษัท ซิน เฮ้อ จำกัด\\nบริษัท แมคกี้แอนด์ทอย จำกัด\\nบริษัท บางกอกโลหะกิจเครื่องเหล็กเครื่องมือ\\nบริษัท ควิก แน็ป ดีเวลลอปเม้นท์ จำกัด\\nบริษัท เอ็มเอ็นเค เมดิคอล จำกัด 7\\nบริษัท พัทยา พาร์ค แลนด์ จำกัด\\nบริษัท เบลลักซ์ (ประเทศไทย) จำกัด\\nบริษัท แฟนตาซี โฮลี่ ไลท์ จำกัด\\nบริษัท เอี่ยมสกุลรัตน์ จำกัด\\nบริษัท เค การเกษตร จำกัด\\nบริษัท แม่โขง อินเตอร์เทรด จำกัด\\nบริษัท ลำปางพูดมาร์เก็ตติ้ง จำกัด\\nห้างหุ้นส่วนจำกัด โยโต ซัพพลาย\\nบริษัท ทรัพย์ริมวัง จํากัด\\nบริษัท อินท์ ไอที จำกัด\\nบริษัท บ้านเนินปาย จํากัด\\nบริษัท วีพี เทค จำกัด\\nบริษัท กรุงเทพหินทราย จำกัด\\nบริษัท\\nสยามกรุงเทพ จำกัด\\nบริษัท ฟอร์จูนปั้นจั่น จำกัด\\nห้างหุ้นส่วนจำกัด ไทยสวอลโล่ เทรดดิ้ง\\nบริษัท หลิวเจริญ จํากัด\\nบริษัท เวเลอร์ เฮลธ์ จํากัด\\nบริษัท เวเลอร์ เมด เอเยนซี จํากัด\\nสำนักงานกองทุนสนับสนุนการสร้างเสริมสุ\"],\"time\":1.334404706954956,\"iapp\":{\"page\":0,\"char\":1004}}', '2025-06-02 02:35:01'),
(19, 'iapp_doc', 'Screenshot_20250605_123114_Gallery.jpg', '{\"text\":[\"วันที่\\n01-01-25\\nเวลา\\nวันที่มีผล\\nยอดยกมา\\n07:57 รับโอนเงิน\\nรายการ\\nถอนเงิน / ฝากเงิน\\nยอดคงเหลือ\\n07-01-25\\n22,746.49\\n22-01-25 02:43 หักบัญชีอัตโนมัติ\\n1,819:83\\n23-01-25\\n00:10 ระค่าไฟฟ้า\\n6,780.52\\n25-01-25\\n15:31 รับโอนเงิน\\n6,083.82\\n28-01-25\\n02:32 ชำระค่าน้ำประปา\\n2,735.56\\nช่องทาง\\nรายละเอียด\\n831,474.59\\n854,221.08 Internet/Mobile SCB\\n852,401.25 (โอนเข้า/หักบัญชีอัตโนมัติ\\n845,620.73 โอนเข้า หักบัญชีอัตโนมัติ\\n851,704.55 K BIZ\\n848,968.99 โอนเข้า /หักบัญชีอัตโนมัติ\\nจาก SCB X9890 บริษัท สุนทรภัณฑ์ก\\nเพื่อชำระ บมจ.โทรคมนาคมแห่งชาติ\\nเพื่อชำระ Ref X6476 การไฟฟ้านครหลวง\\nจาก X8299 บจก. กิตติพงษ์โฮมม\\nเพื่อชำระ Ref X9953 การประปานครหลวง\"],\"time\":0.5285441875457764,\"iapp\":{\"page\":0,\"char\":620}}', '2025-06-05 05:42:52'),
(20, 'iapp_doc', '0502text.png', '{\"text\":[\"รายละเอียด\\nโอนไป X4607 น.ส. สุภาภรณ์ ธรรมศ\\nโอนไป BAY X0910 หจก. สิรินครขนส่งสาร\\nจาก X750M น.ส. ชญาเกษ ตระกูล++\\nจาก: BAY XA4718 NATCHAYA SOHE\\nจาก X5145 น.ส. ณภัทชา ธีรพร ++\\nจาก X5345 น.ส. ณภัทชา ธีรพ\\nจาก X7447 บจก. แพนตา ภูเก็ตรา\\nโอนไป X4607 น.ส. สุภากรณ์ ธรรม\\nโอนไป X1497 บจก. ไทเกษตรชิปปิ\\nจาก X7290 นาย แจ็ค พามท\\nโยนโป KTB X7043 น.ส.นพมาศ สหเกียรต++\\nNan KTB X4378 NAPHONDET RAKBAMRU\\nจาก X7281 น.ส. รุ่งรวิน ชุม\\nจาก SCB X1106 บริษัท ซีลลิ่ง วิ\\nจาก X3037 น.ส. ณัฐ แขไข\\nจาก BAY X7345 YAOWARAT Y++\\nจาก SCB X5980 นางสาว ชญานิน งามและ\\nจาก 20538 MR. ZHUANGWEI C++\\n4 ร ส าง : K0657512\\nจาก 855145 น.ส. ณภัทฯ ธีรพร\\nจาก KTB X9049 MRS. ANGKANA KONGSHE\\nจาก SCB X7566 นางสาว ธวัลรัตน์ 1944\\nwin TTB X8589 MISS PARADI SANGVA++\\nโยนไป LOST X3575 บจก. ทาง น เมดิครา\\nจาก X1452 น.ส. นภษร แสงศิวะ\\nvin BBL X7594 MISS CHOLATHIP LAU++\\n- ไขมไป KTB X9319 นายแสงภพ นิยมในธรร\\nโยนไป SCB X1002 นางสาว ศิริวรรณ พย.\\nโอนไป SCB X8427 นางสาว วรรธิดา จีน+\\nโยนไป SCB X5876 นางสาว สลีกา อินตรง\\nโอนไป X2163 นาย ทรงชัย โรจน์กิจ\\nจาก X2153 นาย ทรงชัย โรจน์กิ\\nโยนไป X2163 นาย ทรงชัย โรจน์กิ...\\nLee Yoood\"],\"time\":0.579852819442749,\"iapp\":{\"page\":0,\"char\":1060}}', '2025-06-05 05:56:37'),
(21, 'iapp_doc', 'Mon1Tex.png', '{\"text\":[\"รายละเอียด\\nจาก BBL X170G MS PISUTCHAYA PHAT++\\nจาก BAAC X3888 นาย สุธิพงษ์ กิจเส\\nจาก SCB X0820 ห้างหุ้นส่วนจำกัด ++\\nann KTB X7890 AMPHAI SANGKA++\\nจาก BBL X8161 MR.PITSANUPONG LEE++\\nจาก X8034 นาย ปรเวศน์ ศรีชัย++\\nโยนไป X2159 นาง แนน ++\\nโยนไป X5607 นาย ชัยวัฒน์ ศรีวิ\\nโอนไป X6063 นาย สมศักดิ์ พรมมา\\n++\\n++\\nโอนไป X7425 นาย พิพัฒน์ อาจปาง\\nโอนไป X5309 นาย นิต จันสน++\\nโยนไป X7537 MR. WIN NAING+++\\nโยนไป X1441 น.ส. กนกพร เทียม++\\nโอนไป X0390 นาย ณัฐพล เสริมสวั\\nโอนไป X4428 MR. TOUNGL LWIN++\\nโอนไป X4220 นาย ณรงค์ เทียมอัม++\\nโอนไป X7410 น.ส. วรรณวิสา ประเ++\\nโอนไป X9448 นาย สิทธินันท์ พ\\nโอนไป X57853 น.ส. นฤมล นามน\\nโอนไป X4853 นาย บุญยัง ศรีวิบู\\nโยนไป X3876 นาย อนันต์ เมื่อแกะ\\nโอนไป TTB X2980 นาย ทิวากร มุกตาก\\n1\\nโอนไป X2822 นาย ณัฐพล จันทล++\\nโอนไป BBL X0543 น.ส. ริวรรณ กรรณ++\\nโอนไป X4948 นาย ภูบดินทร์ เรือ\\nโอนไป X0048 นาย จิรภัทร ทองสุท++\\nโอนไป SCB X2976 นางสาว ณัฐดา พัน++\\nจาก KTB X2750 ANUCHA HENGWANI+++\\nจาก X9481 นาย จิรานุวัฒน์ ยศ++\\nจาก KTB X7291 MRS.MINGKHUAN SAWA+\\n+\\nจาก X4709 นาย พีรัช แซ่ล++\\nจาก KTB X7644 MR.PRATYA BAWORNK++\\nจาก SCB X3569 นาย วัชระ วีรภาพ-\\nจาก GSB X0079 น.ส. ทาดา ตั้งพัฒน++\\nin TTB X5345 MR PRATYA BAWORNKI++\\nจาก BBL XB161 MR.PITSANUPONG LEE+++\"],\"time\":0.5227348804473877,\"iapp\":{\"page\":0,\"char\":1165}}', '2025-06-05 08:57:41'),
(22, 'iapp_doc', 'à¸ à¸²à¸à¸à¹à¸²à¸¢à¸«à¸à¹à¸²à¸à¸­ 2568-06-05 à¹à¸§à¸¥à¸² 16.20.10.png', '{\"text\":[\"รายละเอียด\\nISST 0106 เช็คเที่ 01483311\\nISBT 0934 เช็คเลขที่ 01484424\\nBBL 0291 เบ็คเดรที่ 02648389\\nCheque Collection Fee ISBT 0934 เช็คเลขที่\\n01484424\\nCheque Collection For BBL 0291 เช็คเลขที่\\n02645389\\nCheque Collection Free BAY 0716 เช็คเลขที่\\n55564211\\nCheque Collection Fee ISBT 0106 เช็คเลขที่\\n01483311\\nBBL 013 เช็คเลข 04411749\\nUOBT 0011 เช็คเลขที่ 10160591\\nเช็คเลขที่ 10421301\\nCheque Collection Fee UOBT 0011 เช็คเลขที่\\n10169591\\nเช็คเลขที่ 10421302\\nGSB 1056 เช็คเที่ 23082840\\nKTB 0247 เช็คเลขที่ 10158916\\nSCB 0504 เช็คเลข 00264203\\nUOBT 0037 เช็คเลขที่ 10080677\\nKTB C247 เช็คเลขที่ 10158915\\nISBT 0106 เช็คเลขที่ 01483312\\nBBL 0319 เช็คเลขที่ 91695134\\nจาก KBANK 0021 X1805 นาย ณรงค์ จิรประยุ\\n++ เช็คเลขที่ 68958000\\nจาก KBANK 0251 X5381 น.ส. วสุ ยังวิวัฒ++\\nเช็คเลขที่ 24491654\\nจาก KBANK 0931 X2147 นาย ธีรวุฒิ พรรธ\\nนา++ เช็คเลขที 1000000\\nCheque Collection Fee KBANK 0931 เช็คเลข\\nที่ 10000309\\nCheque Collection Fee KBANK 0251 เช็คเลข\\nที่ 24491654\\nCheque Collection Foo BBL C319 เช็คเลขที่\\n01695134\\nCheque Collection Fee UOBT 0037\\n10080577\"],\"time\":0.5320336818695068,\"iapp\":{\"page\":0,\"char\":1036}}', '2025-06-05 09:20:34'),
(23, 'iapp_doc', 'Screenshot_20250605_162753_Gallery.jpg', '{\"text\":[\"รายละเอียด\\nจาก SCB X3009 นาย ศรีไพร ตลับเง++\\nโอนไป X7111 บจก. สยามเมทัล สต\\nจาก BBL X1684 MR PEERATCH SAEL++\\nจาก X4709 นาย พีรัช แซล\\nจาก SCB X5596 บริษัท เชียงเฮง อ++\\nจาก X9481 นาย จิรานุวัฒน์ ยศ++\\nจาก SCB X2370 นาย ยุทธนา วงศ์++\\nจาก SCB X3559 นาย วัชระ วิรภาส\\nค่าธรรมเนียมหนังสือยืนยันยอดธนาคาร-ลูกค้า\\nทั่วไป\\n++\\nจาก SCB X1084 ห้างหุ้นส่วนจำกัด\\nจาก SCB X5001 นาย เอกฤทธิ์ ภูสว++\\nจาก SCB X5596 บริษัท เชียงเอง อ++\\nโอนไป X7222 บจก. เค.ที.แม็ก++\\nจาก X4709 นาย พีรัช แซล++\\nจาก BBL X1684 MR PEERATCH SAEL++\\nจาก X1018 บจก. วีระวัสดุก่อส++\\nโอนไป X5301 น.ส. นริศรา เถื่อน\\nโอนไป X9807 นาย ชัยวัฒน์ ศรีวิ++\\nโอนไป X6963 นาย สมศักดิ์ พรมมา\\nโอนไป X7425 นาย พิพัฒน์ อาจปา\\nโอนไป X5309 นาย นิต จันสน++\\nโอนไป X7537 MR. WIN NAING++\\nโอนไป X1441 น.ส. กนกพร เทียมอั++\\nโยนไป X0390 นาย ณัฐพล เสริมสวั++\\nโอนไป X4428 MR. TOUNGL LWIN++\\nโอนไป X4220 นาย ณรงค์ เทียมอัม\\nโอนไป X7410 น.ส. วรรณวิสา ประเ++\\nโอนไป X9448 นาย สิทธินันท์ พ\\nโอนไป X5753 น.ส. นฤมล นามน\\nโอนไป X4653 นาย บุญยัง ศรีวิบู++\\nโอนไป X3876 นาย อนันต์ เพื่อแก\\nโอนไป TTB X2980 นาย ทิวากร มุกดาก++\\nโอนไป X2822 นาย ณัฐพล จันทร++\\nโอนไป BBL X0543 น.ส. ริวรรณ กรรณ++\\nโอนไป X4948 นาย ภูบดินทร์ เรือ++\\nโอนไป X0948 นาย จิรภัทร ทองสุท++\"],\"time\":0.5736391544342041,\"iapp\":{\"page\":0,\"char\":1159}}', '2025-06-05 09:33:08');
INSERT INTO `ocr_documents` (`id`, `document_type`, `filename`, `content`, `created_at`) VALUES
(24, 'iapp_doc', 'Screenshot_20250605_163646_Gallery.jpg', '{\"text\":[\"รายละเอียด\\nโอนไป SCB X2976 นางสาว จิณัฐดา พัน++\\nโอนไป X2139 นาง แนน ++\\nจาก SCB X3009 นาย ศรีไพร ตลับเง++\\nจาก X5962 นาย วิศิษฎ์ ประไพบ++\\nโอนไป SCB X1515 นางสาว กฤติยา อุณห++\\nจาก BBL X1684 MR PEERATCH SAEL++\\nรหัสอ้างอิง K0574885\\nจาก SCB X3009 นาย ศรีไพร ตลับเง\\nจาก SCB X2079 นาง เตือนใจ พิศาลด++\\nจาก SCB X3559 นาย วัชระ วิรภาส\\nจาก SCB X2865 หจก.ยินดีวัฒ++\\nจาก X3327 นาย พีรัช แซล++\\nจาก X5999 บจก. ยอดคม 20++\\nจาก BAY X1089 NAKHON THUA++\\n6\\nจาก X9481 นาย จิรานุวัฒน์ ยศ++\\nเพื่อชำระ Ref X9744 กรมสรรพากรเพื่อรับ\\nชำระภาษีผ่านอินเทอร์เน็ต\\nโอนไป KIB X7355. บจ. สำนักงานอรอนงค์ ++\\nเพื่อชำระ Ref X0999 การทางพิเศษแห่ง\\nประเทศไทย\\nจาก TTB X0017 MISS SANGJUN TWESO++\\nจาก SCB X3009 นาย ศรีไพร ตลับเง++\\nจาก X3327 นาย พรช แซล++\\nann TTB X5623 MR PALIT ANURAKTAN++\\nโอนไป X6769 บจก. ซีบร้า ชิบปี\\nจาก 1TB X5623 MR PALIT ANURAKTAN++\\nโอนไป X9675 รุ่งวัฒนามาร์เก็ตต++\\nจาก BBL X1684 MR PEERATCH SAR++\\nจาก BBL X4888 MR TEERACHAI KOW++\\nจาก SCB X5249 บริษัท โฮมพลัส สโต++\\nโอนไป X9009 บริษัท จำกัด พี.บี++\\nจาก X0597 น.ส. สารีรัตน์ ศรี\\nศร++\\nโอนไป X1441 น.ส. กนกพร เทียมอัน\\nจาก BBL X1434 NACHAI TANGPROMPHA+\\nจาก X8565 นาย ชวลิต วิรภาส++\\nal\\nโอนไป SCB X5933 บริษัท เอส เอ็น พี++\"],\"time\":1.5581529140472412,\"iapp\":{\"page\":0,\"char\":1144}}', '2025-06-05 09:39:32'),
(25, 'iapp_doc', 'Screenshot_20250605_164519_Gallery.jpg', '{\"text\":[\"รายละเอียด\\nจาก X3506 บจก. เจริญพร ศรีรา++\\nจาก SCB X0251 นายภัทรพล แก้วกาห++\\nโอนไป X3607 นาย ชัยวัฒน์ ศรีวิ\\nโอนไป X6963 นาย สมศักดิ์ พรมมา++\\nโอนไป X7425 นาย พิพัฒน์ อาจป่า++\\nโอนไป X5309 นาย นิต จันสน++\\nโอนไป X7537 MR. WIN NAING++\\nโอนไป X1441 น.ส. กนกพร เทียมอัน\\nโอนไป X0390 นาย ณัฐพล เสริมสว\\nโอนไป X4428 MR. TOUNGE LWIN++\\nโอนไป X4220 นาย ณรงค์ เทียมอัม++\\nโอนไป X4220 นาย ณรงค์ เทียมอัม++\\nโอนไป X7410 น.ส. วรรณวิสา ประเภ\\nโอนไป X9448 นาย สิทธินันท์ พี่++\\nโอนไป X5753 น.ส. นฤมล นามนน\\nโอนไป X4653 นาย บุญยัง ศรีวิบู++\\nโอนไป X3876 นาย อนันต์ เมื่อแก++\\nโอนไป THB X2980 นาย ทิวากร มุกดาก++\\nโอนไป X2822 นาย ณัฐพล จันทส++\\nโอนไป BBL X0543 น.ส. ริวรรณ กรรณ++\\nโอนไป X4948 นาย ภูบดินทร์ เรือ++\\nโอนไป X0948 นาย จิรภัทร ทองสุท++\\nโอนไป SCB X2976 นางสาว จิณัฐดา พัน++\\nก่อนไป X2139 นาง แนน ++\\nจาก SCB X2924 บริษัท เพียงเฮง อ++\\nจาก BBL X8161 MR.PITSANUPONG LEE++\\nann BBL X1684 MR PEERATCH SAEL++\\n27\\nจาก SCB X1084 หางหุ้นส่วนจำกัด ++\\nจาก X7471 บจก. เจริญเคหะ โฮม++\\nจาก X8565 นาย ชวลิต วิรภาส++\\nเพื่อชำระ Ref X9744 กรมสรรพากรเพื่อรับ\\nชำระภาษีผ่านอินเทอร์เน็ต\\nโอนไป KTB X7355 บจ.สำนักงานอรอนงค์\\nจาก KTB X2310 KAMOL JEATUMR++\\nจาก X6065 นาย กมล เจตนจาร++\\nโอนไป X3284 บริษัท เฮอร์ตัน ++\\nIn BBL X1684 MR PEERATCH SAEL++\"],\"time\":1.4119722843170166,\"iapp\":{\"page\":0,\"char\":1192}}', '2025-06-05 09:47:46'),
(26, 'iapp_doc', 'Screenshot_20250605_165654_Gallery.jpg', '{\"text\":[\"รายละเอียด\\nโอนไป X1204 บริษัท หลุยส์ผลิตภ++\\nจาก X3852 นาย สันติ รังคกุล++\\nจาก BBL X8161 MR.PITSANUPONG LEE++\\nจาก KBANK 0656 X0067 จึงซานการค้าวัสดุ -\\n+ เช็คเลขที่ 25223667\\nCheque Colection Fee KBANK 0656 เช็คเลข\\nท 25223667\\nรีรัตน์\\nจาก X0597 น.ส. สารรถน ศร++\\nโอนไป X7598 บจก. สยามพัฒนพง++\\nศ\\nโอนไป X9448 นาย สิทธินันท์ พี++\\n+\\nจาก X9481 นาย จิรานุวัฒน์ ยศ++\\nจาก X3332 บจก. ธนาวัฒน์ค่าเห++\\nโอนไป SCB X3993 บริษัท พัฒนชัย เคม++\\nรหัสอ้างอิง K0708395\\nโอนไป BBL X0119 บจ.แสงไทยอุตสาหกรร++\\nโอนไป KTB X7355 บจ.สำนักงานอรอนงค์\\nโอนไป TTB X5585 กองทุนสำรองเลี้ยงช++\\nโอนไป SCB X5933 บริษัท เอส เอ็น พี++\\nโอนไป SCB X3993 บริษัท พัฒนชัย เคม++\\nโอนไป SCB X3614 ห้างหุ้นส่วนจำกัด ++\\nโอนไป X9607 นาย ชัยวัฒน์ ศรีวิ++\\nโอนไป X6963 นาย สมศักดิ์ พรมมา ++\\nโอนไป X7425 นาย พิพัฒน์ อาจป่า++\\nโอนไป X5309 นาย นิต จันสน+\\nโอนไป X7537 MR, WIN NAING++\\nโอนไป X1441 น.ส. กนกพร เทียมอัน\\nโอนไป X0390 นาย ณัฐพล เสริมสวั++\\nโอนไป X4428 MR. TOUNGL LWIN++\\nโอนไป X4220 นาย ณรงค์ เทียมอัม++\\nโอนไป X7410 น.ส. วรรณวิสา ประ++\\nโอนไป X9448 นาย สิทธินันท์ พี++\\nโอนไป X5753 น.ส. นฤมล นามนั้น++\\nโอนไป X4653 นาย บุญยัง ศรีวิบู++\\nโอนไป X3876 นาย อนันต์ เมื่อแก++\\nโอนไป TTB X2980 นาย ทิวากร มุกดาก++\\nโอนไป X2822 นาย ณัฐพล จันทส++\\nโอนไป BBL X0543 น.ส. ริวรรณ กรรณ++\\nเษกไป\\n87918 10400\"],\"time\":1.655341625213623,\"iapp\":{\"page\":0,\"char\":1227}}', '2025-06-05 10:09:07'),
(27, 'iapp_doc', 'Screenshot_20250605_171532_Gallery.jpg', '{\"text\":[\"รายละเอียด\\nโอนไป X4948 นาย ภูบดินทร์ เรือ++\\nโอนไป X0048 นาย จิรภัทร ทองสุทธ\\nโอนไป SCB X2976 นางสาว จิณณัฐดา พันธ\\nโอนไป X21:39 นาง แนน ++\\nเพื่อชำระ Ref X5636 บมจ. ทีโอเอ เพ้นท์ (\\nประเทศไทย)\\nจาก X9481 นาย จิรานุวัฒน์ ยศ\\nจาก X5160 น.ส. วัชราภรณ์ รอดจา\\nUOBT 0013 เช็คเลขที่ 10103133\\nBAY 0880 เช็คเลขที่ 46319681\\nจาก SCB X7834 นาย อรุณรัตน์ จงกิจ\\nโอนไป TTB X3838 หจก.แต่น้ำยัง โดย 44\\nจาก SCB X5596 บริษัท เซี้ยงเอง อ\\nโอนไป X5301 น.ส. นริศรา เถื่อน++\\nโอนไป XS607 นาย ชัยวัฒน์ ศรีวิ++\\nโอนไป X6963 นาย สมศักดิ์ พรมมาจะ\\nโยนไป X7425 นาย พิพัฒน์ อาจป่า\\nโอนไป X5309 นาย นิพ จันสน++\\nโยนไป X7537 MR. WIN NAING++\\nโอนไป X0390 นาย ณัฐพล เสริมสวั++\\nโอนไป X4428 MR. TOUNGL LWIN++\\nโอนไป X7410 น.ส. วรรณวิสา ประ++\\nโอนไป X9448 นาย สิทธินันท์ พ\\nโอนไป X5753 น.ส. นฤมล นามน ++\\nโอนไป X4653 นาย บุญยัง ศรีวิบู\\nโอนไป X3876 นาย อนันต์ เมื่อแก++\\nโอนไป TTB X2980 นาย ทิวากร มุกดา ++\\nโอนไป X2822 นาย ณัฐพล จันทส++\\nโอนไป X4948 นาย ภูบดินทร์ เรือ++\\nโอนไป X0948 นาย จิรภัทร ทองสุท++\\nโอนไป SCB X2976 นางสาว จิณัชดา พัน++\\nโอนไป X2139 นาง แนน ++\\nจาก BAY X1103 S.KEE CONCR++:\\nจาก X1343 น.ส. พวงเพ็ญ เทพเก++\\nCheque Collection Fee UOBT 0013 เช็คเลขที่\\n10103133\\nจาก BBL X5659 MR. KAMOL WATTANAP++\"],\"time\":0.5565893650054932,\"iapp\":{\"page\":0,\"char\":1154}}', '2025-06-05 10:24:21'),
(28, 'iapp_doc', 'Screenshot_20250605_172714_Gallery.jpg', '{\"text\":[\"รายละเอียด\\nin BAY X7380 MAHAJAKTOO++\\nจาก X7379 นาย พุฒิพงศ์ อยู่ส\\nจาก SCB X3423 นางสาว รัชนี ชินศร\\nจาก SCB X3423 นางสาว รัชนี ชินศร\\nโอนไป BBL X3599 บริษัท สยามนิสสันร++\\nBAY 0030 เช็คเลขที่ 55603973\\nKTB 0913 เช็คเลขที่ 10208254\\nTTB 0732 เช็คเลขที่ 88006643\\nBAY 0356 เช็คเลขที่ 55438434\\nKTB 0904 เช็คเลขที่ 10194562\\nBBL 0583 เช็คเลขที่ 00219672\\nTTB 0359 เช็คเลขที่ 88021891\\nBBL 0402 เช็คเลขที่ 00545674\\nKBANK 0116 เช็คเลขที่ 53275091\\nKBANK 0145 เช็คเลขที่ 54285613\\nKBANK 0173 เช็คเลขที่ 53464759\\nCheque Collection Fee KBANK 0116 เช็คเลข\\nที่ 53275091\\nCheque Collection Fee KBANK 0173 เช็คเลข\\nที่ 53464759\\nCheque Collection Fee KBANK 0145 เช็คเลข\\nที่ 54285619\\nจาก BAY X0240 PEN WHOLESA++:\\nโอนไป X3666 บจก. ทีอาร์ เอลลิเ++\\nโอนไป X6769 บจก. ซีบร้า ชิบปี\\nโอนไป X9448 นาย สิทธินันท์ พ\\nจาก X4709 นาย พีรัช แซล++\\nจาก BAAC X3668 นาย สุธิพงษ์ กิจเล++\\nจาก SCB X2924. บริษัท เซี้ยงเฮง 244\\nจาก X9481 นาย จิรานุวัฒน์ ยศ.++\\nCheque Collection Fee BAY 0030 เช็คเลข\\n55603973\\nCheque Collection Fee KTB 0913 เช็คเลขที่\\n10208254\\nCheque Collection Fee KTB 0904 เช็คเลขที่\\n10194562\"],\"time\":0.5087587833404541,\"iapp\":{\"page\":0,\"char\":1056}}', '2025-06-05 10:29:35'),
(29, 'iapp_doc', 'IMG_9537.jpeg', '{\"text\":[\"Cheque Collection Fee ISBT 0106 เช็คเลขที่\\n01483312\\nCheque Collection Fee GSB 1056 เช็คเลขที่\\n23082640\\nCheque Collection Fee KTB 0247 เช็คเลขที่\\n10158916\\nCheque Collection Fee KTB 0247 เช็คเลขที่\\n10158915\\nCheque Collection Fee SCB 0504 เช็คเลขที่\\n00264203\\nUOBT 0011 เช็คเลขที่ 10168556\\nเช็คเลขที่ 10421303\\nCheque Collection Fee UOBT 0011 เช็คเลขที่\\n10168556\\nGSB 0507 เช็คเลขที่ 22510810\\nTTB 0345 เช็คเลขที่ 88010359\\nISBT 0106 เช็คเลขที่ 01483313\\nTTB 0781 เช็คเลขที่ 88000834\\nSCB 0607 เช็คเลขที่ 00581609\\nจาก KBANK 0143 X5822 นาย สมบัติ ทรัพย์พ\\n++ เช็คเลขที่ 34920412\\nCheque Collection Fee KBANK 0143 เช็คเลข\\nที่ 34920412\\nCheque Collection Fee GSB 0507 เช็คเลขที่\\n22510810\\nCheque Collection Fee SCB 0607 เช็คเลขที่\\n00581609\\nCheque Collection Fee TTB 0781 เช็คเลขที่\\n88000834\\nCheque Collection Fee ISBT 0106 เช็คเลขที่\\n01483313\\nเช็คเลขที่ 10421304\\nBAY 0314 เช็คเลขที่ 56030451\\nSCB 0850 เช็คเลขที่ 16218426\\nCIMBT 0009 เช็คเลขที่ 10004755\\nKTB 0916 เช็คเลขที่ 10250935\\nเช็คเลขที่ 10421305\\nพ\\ne\"],\"time\":0.5750324726104736,\"iapp\":{\"page\":0,\"char\":987}}', '2025-06-05 10:54:36'),
(30, 'iapp_doc', 'à¸ à¸²à¸à¸à¹à¸²à¸¢à¸«à¸à¹à¸²à¸à¸­ 2568-06-05 à¹à¸§à¸¥à¸² 18.07.53.png', '{\"text\":[\"Cheque Collection Fee BAY 0314 เช็คเลขที่\\n56030451\\nCheque Collection Fee KTB 0916 เช็คเลขที่\\n10250935\\nCheque Collection Fee CIMBT 0009 เช็คเลข\\nที่ 10004755\\nBBL 0402 เช็คเลขที่ 00545684\\nUOBT 0013 เช็คเลขที่ 10103341\\nจาก BAY X1063 N++\\nเช็คเลขที่ 10421306\\nCheque Collection Fee UOBT 0013 เช็คเลขที่\\n10103341\\nCheque Collection Fee BBL (402 เช็คเลขที่\\n00545684\\nเช็คเลขที่ 10421307\\nBBL 0583 เช็คเลขที่ 00219290\\nKTB 0805 เช็คเลขที่ 10409634\\nUOBT 0143 เช็คเลขที่ 10043456\\nจาก KBANK 0207 X2119 นาย ธวัชชัย รุ่งอ\\n+ เช็คเลขที่ 43535437\\nจาก KBANK 0319 X5898 หจก. เส็งพาณิชย์เห\\n++ เช็คเลขที่ 22084350\\nCheque Collection Fee KBANK 0207 เช็คเลข\\nที่ 43535437\\nCheque Collection Fee KBANK 0319 เช็คเลข\\nที่ 22084350\\nเช็คเลขที่ 10421308\\nCheque Collection Fee UOBT 0143 เช็คเลขที่\\n10043456\\nCheque Collection Fee BBL 0583 เช็คเลข\\n00219290\\nCheque Collection Fee KTB O505 เช็คเลขที่\\n10403634\\nBBL 2484 เช็คเลขที่ 00596386\\nจาก KBANK 0145 X2222 นาย ชัยรัชต์ วิวัฒ\\nเช็คเลขที่ 54285651\\nCheque Collection Foe KBANK 0145 เช็คเถ\\nที่ 54285651\"],\"time\":0.8057427406311035,\"iapp\":{\"page\":0,\"char\":1008}}', '2025-06-05 11:08:28');

-- --------------------------------------------------------

--
-- Table structure for table `ocr_invoices`
--

CREATE TABLE `ocr_invoices` (
  `id` int(11) NOT NULL,
  `invoice_type` varchar(255) DEFAULT NULL,
  `invoice_book` varchar(255) DEFAULT NULL,
  `invoice_id` varchar(255) DEFAULT NULL,
  `invoice_date` varchar(50) DEFAULT NULL,
  `purchase_order_id` varchar(255) DEFAULT NULL,
  `issuer_name` varchar(255) DEFAULT NULL,
  `issuer_address` text DEFAULT NULL,
  `issuer_tax_id` varchar(20) DEFAULT NULL,
  `issuer_phone` varchar(50) DEFAULT NULL,
  `customer_name` varchar(255) DEFAULT NULL,
  `customer_address` text DEFAULT NULL,
  `customer_tax_id` varchar(20) DEFAULT NULL,
  `customer_phone` varchar(50) DEFAULT NULL,
  `total_cost` decimal(10,2) DEFAULT NULL,
  `discount` decimal(10,2) DEFAULT NULL,
  `total_cost_after_discount` decimal(10,2) DEFAULT NULL,
  `vat` decimal(10,2) DEFAULT NULL,
  `grand_total` decimal(10,2) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `ocr_invoices`
--

INSERT INTO `ocr_invoices` (`id`, `invoice_type`, `invoice_book`, `invoice_id`, `invoice_date`, `purchase_order_id`, `issuer_name`, `issuer_address`, `issuer_tax_id`, `issuer_phone`, `customer_name`, `customer_address`, `customer_tax_id`, `customer_phone`, `total_cost`, `discount`, `total_cost_after_discount`, `vat`, `grand_total`, `created_at`) VALUES
(26, 'ต้นฉบับ ใบเสร็จรับเงิน', 'IV6801', '0072', '10/01/68', 'S00005/1267', 'บริษัท พีพี พลาสติกปากช่อง จำกัด', '718 หมู่ที่ 18 ตำบลจันทึก อำเภอปากช่อง จังหวัดนครราชสีมา', '0-3055-58002-81-3', '081-750-2463', 'บริษัท บัวทองวัฒนาอุตสาหกรรมฝาขวด จำกัด', '27 หมู่ที่ 4 ถนนพหลโยธิน ตำบลคลองหนึ่ง อำเภอคลองหลวง จังหวัดปทุมธานี', '12120', NULL, '55900.00', '0.00', '55900.00', '3913.00', '59813.00', '2025-05-29 13:08:32'),
(27, 'ต้นฉบับ ใบเสร็จรับเงิน', 'IV6801', '0135542000257', '08/01/68', 'SO0005/1267', 'บริษัท พีพี พลาสติกปากช่อง จำกัด', '718 หมู่ที่ 18 ตำบลจันทึก อำเภอปากช่อง จังหวัดนครราชสีมา', '0-3055-58002-81-3', '081-750-2463', 'บริษัท บัวทองวัฒนาอุตสาหกรรมฝาขวด จำกัด', '27 หมู่ที่ 4 ถนนพหลโยธิน ตำบลคลองหนึ่ง อำเภอคลองหลวง จังหวัดปทุมธานี', NULL, NULL, '29900.00', '0.00', '29900.00', '2093.00', '31993.00', '2025-05-29 13:08:47'),
(30, 'ต้นฉบับ ใบเสร็จรับเงิน', 'IV6801', '0057', '08/01/68', 'S00005/1267', 'บริษัท พีพี พลาสติกปากช่อง จำกัด', '718 หมู่ที่ 18 ตำบลจันทึก อำเภอปากช่อง จังหวัดนครราชสีมา', '0-3055-58002-81-3', '081-750-2463', 'บริษัท บัวทองวัฒนาอุตสาหกรรมฝาขวด จำกัด', '27 หมู่ที่ 4 ถนนพหลโยธิน ตำบลคลองหนึ่ง อำเภอคลองหลวง จังหวัดปทุมธานี', '0135542000257', NULL, '29900.00', '0.00', '29900.00', '2093.00', '31993.00', '2025-05-29 13:29:56'),
(31, 'ต้นฉบับ ใบเสร็จรับเงิน', 'IV6801', '0072', '10/01/68', 'P00005/1267', 'บริษัท พีพี พลาสติกปากช่อง จำกัด', '718 หมู่ที่ 18 ตำบลจันทึก อำเภอปากช่อง จังหวัดนครราชสีมา', '0-3055-58002-81-3', '081-750-2463', 'บริษัท บัวทองวัฒนาอุตสาหกรรมฝาขวด จำกัด', '27 หมู่ที่ 4 ถนนพหลโยธิน ตำบลคลองหนึ่ง อำเภอคลองหลวง จังหวัดปทุมธานี 12120', '0135542000257', NULL, '55900.00', '0.00', '55900.00', '3913.00', '59813.00', '2025-05-29 13:30:15'),
(34, 'ต้นฉบับ ใบเสร็จรับเงิน', 'IV6801', '0081', '11/01/68', 'S00005/1267', 'บริษัท พีพี พลาสติกปากช่อง จำกัด', '718 หมู่ที่ 18 ตำบลจันทึก อำเภอปากช่อง จังหวัดนครราชสีมา', '0-3055-58002-81-3', '081-750-2463', 'บริษัท บัวทองวัฒนาอุตสาหกรรมฝาขวด จำกัด', '27 หมู่ที่ 4 ถนนพหลโยธิน ตำบลคลองหนึ่ง อำเภอคลองหลวง จังหวัดปทุมธานี', NULL, NULL, '18044.00', '0.00', '18044.00', '1263.08', '19307.08', '2025-05-29 13:31:24'),
(35, 'ต้นฉบับ ใบเสร็จรับเงิน', 'IV6801', '0072', '10/01/68', 'S00005/1267', 'บริษัท พีพี พลาสติกปากช่อง จำกัด', '718 หมู่ที่ 18 ตำบลจันทึก อำเภอปากช่อง จังหวัดนครราชสีมา', '0-3055-58002-81-3', '081-750-2463', 'บริษัท บัวทองวัฒนาอุตสาหกรรมฝาขวด จำกัด', '27 หมู่ที่ 4 ถนนพหลโยธิน ตำบลคลองหนึ่ง อำเภอคลองหลวง จังหวัดปทุมธานี 12120', '0135542000257', NULL, '55900.00', '0.00', '55900.00', '3913.00', '59813.00', '2025-06-05 18:21:18'),
(36, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '14', '0700', '6/5/68', NULL, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'I-Pex (THAILAND) Co Ltd', '700/390 Moo. Tambol Donhuaron Ampher Muangchonburi Chonburi 20000', '0115543003764', NULL, '12000.00', '0.00', '12000.00', '840.00', '24840.00', '2025-06-10 08:54:24'),
(37, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0701', '6/5/68', NULL, 'รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', '1-Rex (THAILAND) Co., Ltd (Head office)', '700/390 Moo.b Tambol Donhuaroh Ampher Muangchonburi Chonburi 20000', '0115543003764', NULL, '11500.00', '0.00', '11500.00', '805.00', '12305.00', '2025-06-10 09:48:11'),
(38, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0703', '6/5/68', NULL, 'AROON MANSION CO., LTD.', 'สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', '1-Pex (THAILAND) CO., Ltd', '700/390 moab Tambol Donhuaron Ampher muangchonburi Chonburi 20000', '0115543003764', NULL, '10500.00', '0.00', '21735.00', '735.00', '21735.00', '2025-06-10 10:09:18'),
(39, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0702', '6/5/68', NULL, 'NG AROON MANSION CO., LTD.', 'อยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', '1-Pex (THAILAND) Co, Ltd', '700/390 Moo Tambol Donhuaron Ampher Muang Chonburi Chonburi 20000', '0115543003464', NULL, '11500.00', '0.00', '11500.00', '805.00', '23805.00', '2025-06-10 10:09:37'),
(40, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0704', '15/06/68', NULL, 'HUNG AROON MANSION CO., LTD.', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Takafusa Okamura', 'Fukuoka/Japan', NULL, NULL, '6439.25', '0.00', '6439.25', '450.75', '6890.00', '2025-06-10 10:32:33'),
(41, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0705', '6/5/68', NULL, 'HUNG AROON MANSION CO., LTD.', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Kanzaki Siego', 'Osaka / Japan', NULL, NULL, '2396.26', NULL, NULL, '167.74', '2564.00', '2025-06-10 10:32:46'),
(42, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0706', '6/5/68', NULL, 'HONG AROON MANSION CO., LTD.', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Kazuhiro Sanefuji', 'Fukuoka/Japan', NULL, NULL, '2154.91', '0.00', '2154.91', '150.79', '2305.70', '2025-06-10 10:33:01'),
(43, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0707', '6/5/68', NULL, 'RUNG AROON MANSION CO., LTD.', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Yamashita Hiromitsu', 'Saga/Japan', NULL, NULL, '2428.97', '0.00', '2428.97', '170.03', '2599.00', '2025-06-10 10:33:16'),
(44, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0708', '24/05/68', NULL, 'HUNG AROON MANSION CO., LTD.', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Hajime Ida', 'Japan', NULL, NULL, '2192.06', '0.00', '2192.06', '153.44', '7345.50', '2025-06-10 10:33:29'),
(45, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0709', '24/5/68', NULL, 'RUNG AROON MANSION CO., LTD.', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'คุณกนกพิธณ์ เพชรโพธิ์', '158/2 ม.16 ต.บางปะกง อ.บางปะกง จ.ฉะเชิงเทรา', NULL, NULL, '2869.62', '0.00', '2869.62', '200.87', '4070.49', '2025-06-10 10:33:46'),
(46, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0710', '24/05/68', NULL, 'AROON MANSION CO., LTD.', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'คุณ นัชชา เผ่าพาล', '89/96 ซ. กรุงธนบุรี 1 แขวงคลองสาน กทม.', NULL, NULL, '2534.10', '0.00', '2534.10', '177.39', '2711.49', '2025-06-10 10:34:04'),
(47, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0720', '26/05/68', NULL, NULL, 'แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Sumant menta', 'India', NULL, NULL, '3557.47', '0.00', '3557.47', '249.02', '9806.49', '2025-06-10 10:47:37'),
(48, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0719', '26/5/68', NULL, NULL, 'ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Takahisa Fujii', 'Hokkaido/Japan', NULL, NULL, '2643.46', '0.00', '2643.46', '185.04', '4828.50', '2025-06-10 10:47:51'),
(49, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0718', '25/5/68', NULL, NULL, '2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'คุณ โอ ผกา', '252/28 ม.8 ต.ทุ่งใหญ่ อ.หาดใหญ่ จ.สงขลา', NULL, NULL, '3200.46', '0.00', '3200.46', '224.03', '8124.49', '2025-06-10 10:48:06'),
(50, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0717', '25/5/68', NULL, NULL, '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Richard Watson', 'อังกฤษ (UK)', NULL, NULL, '2485.51', '0.00', '2485.51', '173.99', '8659.50', '2025-06-10 10:48:20'),
(51, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0716', '25/05/68', NULL, 'ARCON MANSION CO., LTD.', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Ms. May Sabal khaing', 'Myanmar', NULL, NULL, '1898.13', '0.00', '1898.13', '132.87', '6431.00', '2025-06-10 10:48:34'),
(52, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0715', '25/5/68', NULL, NULL, '36 แนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'คุณ มิวัตต์ ตรีน้ำเงิน', '59/518 ม.4 ต.ลาดสวาย อ.ลำลูกกา จ.ปทุมธานี', NULL, NULL, '2704.21', '0.00', '2704.21', '189.29', '2893.50', '2025-06-10 10:48:47'),
(53, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0714', '25/05/68', NULL, 'MANSION CO., LTD.', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'คุณ รัตนาภรณ์ ชะมะที', '172 ซ.14 ต.หนองไผ่ อ.โกสุมพิสัย จ.มหาสารคาม', NULL, NULL, '1856.07', '0.00', '1856.07', '129.92', '6485.99', '2025-06-10 10:49:01'),
(54, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0713', '25/5/68', NULL, NULL, '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Hoon Ren Bar', 'สิงคโปร์', NULL, NULL, '3547.66', '0.00', '3547.66', '248.34', '8296.00', '2025-06-10 10:49:15'),
(55, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0712', '24/05/68', NULL, NULL, 'สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Hisatoshi Hamana', 'Japan', NULL, NULL, '2150.46', '0.00', '2150.46', '150.53', '6700.99', '2025-06-10 10:49:28'),
(56, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0711', '24/05/68', NULL, 'KUNG AROON MANSION CO., LTD.', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Takeya kaneko', 'Gumma/Japan', NULL, NULL, '2783.18', '0.00', '2783.18', '194.82', '4400.00', '2025-06-10 10:49:40'),
(57, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0742', '30/05/68', NULL, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Ms. Thin Thin Latt', 'Myanmar', NULL, NULL, '4404.16', '0.00', '4404.16', '308.29', '8712.45', '2025-06-10 11:03:10'),
(58, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0741', '30/5/18', NULL, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'คุณ ณัฐพล สังข์ทอง', '16 ซ. รามอินทรา 23 แขวงอนุสาวรีย์ กทม.', NULL, NULL, '2646.26', '0.00', '2646.26', '185.24', '6831.50', '2025-06-10 11:03:25'),
(59, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0740', '30/05/68', NULL, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Ms. Andriana Guidoda', 'USA', NULL, NULL, '3274.29', '0.00', '3274.29', '229.20', '8003.49', '2025-06-10 11:03:39'),
(60, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0739', '29/5/68', NULL, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'คุณ อาทร บุญสิทธิ์', '472,15 ม. 7 ต.อ้อมใหญ่ อ.สามพราน จ.นครราชสีมา', NULL, NULL, '3366.82', '0.00', '3366.82', '235.68', '4602.50', '2025-06-10 11:03:52'),
(61, 'สำเนา ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0738', '29/5/68', NULL, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Gary Hatton', NULL, NULL, NULL, '2035.05', '0.00', '2035.05', '142.45', '6677.50', '2025-06-10 11:04:08'),
(62, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0737', '29/05/68', NULL, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Paul Raymand Doyon', 'USA', NULL, NULL, '2464.01', '0.00', '2464.01', '172.48', '2636.49', '2025-06-10 11:04:22'),
(63, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0736', '29/5/68', NULL, NULL, 'พุท 2 สุขุมวิท 36 ถนนสุขุมวิท', '0105548152521', '02-665-6000', 'Mr. Okai kenichi', 'Hyogo/Japan', NULL, NULL, '2525.23', '0.00', '2525.23', '176.77', '10702.00', '2025-06-10 11:04:38'),
(64, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0735', '29/5/68', NULL, NULL, 'สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ', '0105548152521', '02-665-6000', 'Mr. Andrew Tyler Nathan', 'USA', NULL, NULL, '5856.05', '100.00', '5756.05', '409.92', '14265.97', '2025-06-10 11:04:53'),
(65, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0734', '29/5/68', NULL, NULL, NULL, '0105548152521', '02-665-6000', 'Mr. Hiromichi Ide', 'Japan', NULL, NULL, '5062.62', '0.00', '5062.62', '354.38', '13417.00', '2025-06-10 11:05:11'),
(66, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0733', '28/5/68', NULL, NULL, NULL, '0105548152521', NULL, 'คุณ พีรวัส มงคลนิมิตร', '873/11 ถ. ราษฎร์บรรจบ ต.มหาชัย อ.เมืองสมุทรสาคร จ.สมุทรสาคร', NULL, NULL, '2927.09', '0.00', '2927.09', '204.90', '4400.00', '2025-06-10 11:05:27'),
(67, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0732', '28/05/68', NULL, NULL, NULL, '0105548152521', '02-665-6000', 'คุณ วริศรา ปทุมรัตน์ประชา', '59/348 ซ. สาธิมาล 5 ซ.16 แขวงสายไหม กทม.', NULL, NULL, '2355.14', '0.00', '2355.14', '164.86', '6920.00', '2025-06-10 11:05:41'),
(68, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0731', '28/5/68', NULL, NULL, NULL, '0105548152521', '02-665-6000', 'คุณ อนาวรณ์ พงศ์เมธาวี', NULL, NULL, NULL, '2774.30', '0.00', '2774.30', '194.20', '8968.50', '2025-06-10 11:05:56'),
(69, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0730', '28/5/68', NULL, NULL, NULL, '0105548152521', '02-665-6000', 'คุณ อาทิตย์ สริยวิรพันธ์', '24/11/51 ถ.ลาดพร้าว แขวงสะพานสอง เขตวังทองหลาง กทม.', NULL, NULL, '3979.90', '0.00', '3979.90', '278.59', '8758.49', '2025-06-10 11:06:14'),
(70, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0729', '27/5/68', NULL, NULL, 'เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'คุณพบผา นรสาร', '1628/4 ถ. สุรนารายณ์ ต.เมือง จ.นครราชสีมา', NULL, NULL, '2759.34', '0.00', '2759.34', '193.15', '2952.49', '2025-06-10 11:06:28'),
(71, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0728', '27/5/68', NULL, NULL, NULL, '0105548152521', NULL, 'Ms. Tin Tin Htay', NULL, NULL, NULL, '8790.53', '0.00', '8790.53', '615.34', '17405.87', '2025-06-10 11:06:42'),
(72, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0727', '27/5/68', NULL, NULL, NULL, '0105548152521', '02-665-6000', 'Mr. Lorenzo Tomasi', 'Gorizia/Italy', NULL, NULL, '5774.30', '0.00', '5774.30', '404.20', '14178.50', '2025-06-10 11:06:59'),
(73, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0726', '27/5/68', NULL, NULL, NULL, '0105548152521', '02-665-6000', 'เฉลิมสัณห์ เกียรติศรีชาติ', '722/48 ต.สมุทร คลองเตย กทม.', NULL, NULL, '1250.00', NULL, NULL, '87.50', '7337.50', '2025-06-10 11:07:17'),
(74, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0725', '27/5/68', NULL, NULL, NULL, '0105548152521', '02-665-6000', 'ณ อมา สวยรูป', '40/618 แขวงสามวาตะวันตก\n17 คลองสามวา กทม.', NULL, NULL, '2396.26', '0.00', '2396.26', '167.74', '8564.00', '2025-06-10 11:07:33'),
(75, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', NULL, '0724', '27/5/68', NULL, NULL, NULL, '0105548152521', '02-665-6000', 'Mrs. Yukari Yanaka', 'Tokyo/Japan', NULL, NULL, '6502.80', '0.00', '6502.80', '455.20', '14958.00', '2025-06-10 11:07:49'),
(76, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0723', '27/5/68', NULL, NULL, NULL, '0105548152521', NULL, 'Ms. Chika Tsurumaru', 'Japan', NULL, NULL, '1970.09', '0.00', '1970.09', '137.91', '8108.00', '2025-06-10 11:08:04'),
(77, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0722', '26/05/68', NULL, 'RUNG AROON MANSION CO., LTD.', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Maimilian Menzer', 'Germany', NULL, NULL, '2150.46', '0.00', '2150.46', '150.53', '6700.99', '2025-06-10 11:08:21'),
(78, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', '15', '0721', '26/05/68', NULL, NULL, '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', '02-665-6000', 'Mr. Tomoya Murata', 'Japan', NULL, NULL, '2335.98', '0.00', '2335.98', '163.52', '6999.50', '2025-06-10 11:08:41'),
(79, 'ต้นฉบับใบกำกับภาษี/ใบเสร็จรับเงิน', NULL, '11190018002760', '28 เม.ย. 2568', NULL, 'บิ๊กซี ซูเปอร์เซ็นเตอร์ บมจ. (สาขาพระราม 4)', '2929 ถนนพระราม 4 แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0107536000633', NULL, 'บริษัท รุ่งอรุณ แมนชั่น สำนักงานใหญ่', '3/9 ซอยนภาศัพท์ 2 ถนนสุขุมวิท36 แขวงคลองเตย เขตคลองเตย กรุงเทพมหานคร 10110', '0105548152521', '026656000', '384.11', '0.00', '384.11', '26.89', '411.00', '2025-06-10 13:28:14'),
(80, 'ใบเสร็จรับเงิน', NULL, 'RC68-114', '29/05/2568', 'IV68-05-037', 'บริษัท โซเลนท์ ซินเนอร์ยี่ จำกัด', '119/138-139 หมู่ 18 ถ.สุขสวัสดิ์ ต.บางพึ่ง อ.พระประแดง จ.สมุทรปราการ 10130', '0105548152521', '0-2817-1818', 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 คลองเตย กรุงเทพฯ 10110', NULL, NULL, '7000.00', '0.00', '7000.00', '490.00', '7490.00', '2025-06-10 14:09:50'),
(81, 'บิลเงินสด/ใบกำกับภาษี', NULL, 'HS6805476', '26/05/68', NULL, 'บริษัท พรบันดาลโซคอีเล็คทริค จำกัด', '4 ถ.ยมราชสุขุม แขวงป้อมปราบ เขตป้อมปราบศัตรูพ่าย กทม. 10100', '0105542012042', '02-622 7240-41', 'บริษัท รุ่งอรุณแมนชั่น จำกัด', '3/9 ซอยสุขุมวิท 36 แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', NULL, '1308.60', '0.00', '1308.60', '91.60', '1400.20', '2025-06-10 14:10:00'),
(82, 'ใบกำกับภาษี', NULL, 'SK-INV-250512', '21/05/2568', '0105548152521', 'ร้านเอส เค แอร์ แอนด์ เซอร์วิส (สำนักงานใหญ่)', '8/5 ม.12 ต.บางกอบัว อ.พระประแดง จ.สมุทรปราการ 10130', '3-5706-00115-52-6', '086-9069134', 'บริษัท รุ่งอรุณแมนชั่น จำกัด', '3/9 ซอยสุขุมวิท 36 แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', NULL, NULL, '15275.00', '0.00', '15275.00', '999.30', '15275.00', '2025-06-10 14:10:12'),
(83, 'ใบกำกับภาษี', NULL, 'SK-INV-250511', '21/05/2568', NULL, 'ร้านเอสโค แอร์ แอนด์ เซอร์วิส (สำนักงานใหญ่)', '8/5 ม.12 ต.บางกอบัว อ.พระประแดง จ.สมุทรปราการ 10130', '3-5706-00115-52-6', '086-9069134', 'บริษัท รุ่งอรุณแมนชั่น จำกัด', '3/9 ซอยสุขุมวิท 36 แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', NULL, '2500.00', '0.00', '2500.00', '175.00', '2675.00', '2025-06-10 14:10:23'),
(84, 'ใบกำกับภาษี/ใบส่งสินค้า', 'SAC680514', '009', '14/05/2568', 'SO6805-0684', 'บริษัท คลีนิคสุขภัณฑ์ จำกัด', '373 ถนนมหาพฤฒาราม แขวงมหาพฤฒาราม เขตบางรัก กรุงเทพฯ 10500', '0 1055 33147 917', '0-2236-0065,0-2236-8761-3,0-2238-4148,0-2238-4802', 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอย สุขุมวิท 36 แขวงคลองตัน เขตคลองเตย กรุงเทพฯ 10110', '0105548152521', NULL, '550.00', '0.00', '550.00', '38.50', '588.50', '2025-06-10 14:10:34'),
(85, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', '0616805007696', NULL, '14 พฤษภาคม 2568', NULL, 'การไฟฟ้านครหลวง', 'อาคารวัฒนวิภาส เลขที่ 1192 ถนนพระรามที่ 4 แขวงคลองเตย เขตคลองเตย กรุงเทพฯ 10110', '0994000165200', NULL, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซ.สุขุมวิท36 แขวงคลองตัน เขตคลองเตย กรุงเทพมหานคร 10110', '0105548152521', NULL, '61995.35', '0.00', '61995.35', '4339.67', '66335.02', '2025-06-10 14:10:44'),
(86, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, 'A1406461111', '14/05/2568', NULL, 'การประปานครหลวง', '400 ถนนประชาชื่น ทุ่งสองห้อง หลักสี่ กรุงเทพฯ 10210', '0994000165463', NULL, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ตรอก/ซอยสุขุมวิท 36 แขวงคลองตัน เขตคลองเตย กรุงเทพมหานคร 10110', '0105548152521', NULL, '5368.50', '0.00', '5368.50', '375.80', '5744.30', '2025-06-10 14:10:54'),
(87, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', 'DRCPV03SPN67/2505/0203', '660436863', '13/05/2025', '36805011047249', 'บริษัท ทริปเปิลที บรอดแบนด์ จำกัด (มหาชน)', 'เลขที่ 200 หมู่ที่ 4 ถ.แจ้งวัฒนะ ต.ปากเกร็ด อ.ปากเกร็ด นนทบุรี 11120', '0107550000149', NULL, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด(สำนักงานใหญ่)', '3/9 รุ่งอรุณแมนชั่น ซ.นภาศัพท์2 ถนนสุขุมวิท36 แขวงคลองตัน เขตคลองเตย จ.กรุงเทพมหานคร 10110', '0105548152521', NULL, '642.00', '0.00', '642.00', '42.00', '624.00', '2025-06-10 14:11:01'),
(88, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', 'B00160034732', NULL, '13/05/2568', NULL, 'บริษัท โทรคมนาคมแห่งชาติ จำกัด (มหาชน)', '99 ถ.แจ้งวัฒนะ ทุ่งสองห้อง หลักสี่ กรุงเทพฯ 10210', '0107564000014', '0-2428-4238', 'บจก.รุ่งอรุณ แมนชั่น', '3/9 ซ.สุขุมวิท 36 แขวงคลองตัน เขตคลองเตย กทม. 10110', '0105548152521', '026656196', '1391.00', '0.00', '1391.00', '91.00', '1326.00', '2025-06-10 14:11:13'),
(89, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, 'T2505757', '09 พฤษภาคม 2568', NULL, 'MITSUBISHI ELEVATOR (THAILAND) CO., LTD.', 'ชั้น 9-10, 12 อาคารบางนาทาวเวอร์ เอ 2/3 หมู่ 14 ถ.เทพรัตน ต.บางแก้ว อ.บางพลี จ.สมุทรปราการ 10540', '0-1055-20018-90-1', NULL, 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอยสุขุมวิท 36 แขวงคลองจั่น เขตคลองเตย กรุงเทพฯ', '0 1055 48152 52 1', NULL, '27000.00', '0.00', '27000.00', '1890.00', '28890.00', '2025-06-10 14:11:24'),
(90, 'ใบเสร็จรับเงินและใบกำกับภาษี', NULL, '68173', '09/05/2568', NULL, 'บริษัท รักษาความปลอดภัย เจพีไอ ซีเคียวริตี้ เซอร์วิสเซส จำกัด (สำนักงานใหญ่)', 'เลขที่ 213/13 ซอยรามคำแหง 112 แขวงสะพานสูง เขตสะพานสูง กรุงเทพมหานคร รหัสไปรษณีย์ 10240', '0105563082546', '02-373-1018', 'บริษัท รุ่งอรุณ แมนชั่น จำกัด (สำนักงานใหญ่)', '3/9 ซอยสุขุมวิท 36 แขวงคลองตัน เขตคลองเตย กรุงเทพมหานคร รหัสไปรษณีย์ 10110', '0-1055-48152-52-1', NULL, '43404.00', '0.00', '43404.00', '3038.28', '46442.28', '2025-06-10 14:11:36'),
(91, 'ใบกำกับภาษี / TAX INVOICE', NULL, 'C210135688', '03/05/2025', 'B0013-P01-2505030008', 'บริษัท ไอที ซิตี้ จำกัด (มหาชน)', 'ศูนย์การค้า เดอะ พาลาเดียม เวิลด์ ช้อปปิ้ง เลขที่ 555 ชั้น B1,B2,5 ถนนราชปรารภ แขวงมักกะสัน เขตราชเทวี กรุงเทพฯ 10400 (สำนักงานใหญ่)', '0107545000349', '0-2656-5030', 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', 'เลขที่ 3/9 ซอยสุขุมวิท 36 แขวงคลองตัน เขตคลองเตย กรุงเทพมหานคร 10110', '0105548152521', NULL, '1950.00', '60.00', '1890.00', '123.64', '1890.00', '2025-06-10 14:11:48'),
(92, 'ใบกำกับภาษี', NULL, 'SI2505005992', '02-05-2025', 'OM2505041135BEAC', 'OfficeMate บริษัท ออฟฟิศเมท (ไทย) จำกัด', '919/555 อาคารเซาท์ทาวเวอร์ ชั้น 14 ห้อง 2-6 และ 9 ถนนสีลม แขวงสีลม เขตบางรัก กรุงเทพมหานคร 10500', '0105537143215', '1281', 'บริษัท รุ่งอรุณ แมนชั่น จำกัด', '3/9 ซอยนภาศัพท์ 2 สุขุมวิท 36 แขวงคลองตัน เขตคลองเตย กรุงเทพมหานคร 10110', '0105548152521', '0816394999', '3514.02', '233.64', '3280.38', '229.63', '3510.01', '2025-06-10 14:11:59'),
(93, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '02081252626', '06-05-2025', NULL, 'makro', '34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ตำบลบางพูด อำเภอปากเกร็ด จังหวัดนนทบุรี 11120', '0105553079712', '02-0007851-60', '002 033', NULL, NULL, NULL, '182.24', '0.00', '182.24', '12.76', '195.00', '2025-06-17 16:41:36'),
(94, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', NULL, '002141242445', '1-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', 'สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '02-0007851-60', NULL, NULL, '0105553079712', NULL, '8323.91', '0.00', '8593.25', '269.34', '8593.25', '2025-06-17 16:45:00'),
(95, 'ใบส่งของ', NULL, '241', '02/05/2568', NULL, 'บริษัท บุญรอดเทรดดิ้ง จำกัด (สาขาบางบัวทอง)', 'เลขที่ 99 หมู่ที่ 4 ต.ละหาร อ.บางบัวทอง จ.นนทบุรี 11110', '0105531044614', '02-1944163', 'บริษัท แพรว 888 จำกัด', 'เลขที่ 100/2 หมู่ 2 ถนนแจ้งวัฒนะ ซอยแจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '2710.50', '0.00', '2710.50', '189.74', '2900.24', '2025-06-17 16:45:07'),
(96, 'ใบเสร็จรับเงิน', NULL, '680002272', '02/05/68', NULL, 'บริษัท ดิสโพซะเบิล กูตส์ ซัพพลาย จำกัด', '54/5 หมู่ 8 ต.คลองพระอุดม อ.ปากเกร็ด จ.นนทบุรี 11120', '0125534001908', '0 2159 8130-32, 08 9177 8600, 08 6374 3648', 'บริษัท แพรว 888 จำกัด', '100/2 ม.2 ซอยแจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กทม. 10210', '0105553079712', '02-575 5888', '2595.00', '0.00', '2595.00', '181.65', '2776.65', '2025-06-17 16:45:14'),
(97, 'ใบกำกับภาษี / ใบเสร็จรับเงิน', NULL, '148210', '02/05/2025', NULL, 'บริษัท โฮม โปรดักส์ เซ็นเตอร์ จำกัด (มหาชน)', '126 ถนนพหลโยธิน ตำบลประชาธิปัตย์ อำเภอธัญบุรี จังหวัด ปทุมธานี 12130', '0107544000043', '1284', 'บริษัท แพรว 888 จำกัด', 'เลขที่ 100/2 หมู่ 2 ถนน แจ้งวัฒนะ แขวง ทุ่งสองห้อง เขต หลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '285.98', '0.00', '285.98', '20.02', '306.00', '2025-06-17 16:45:23'),
(98, 'ใบส่งของ/ใบกำกับภาษี/ใบเสร็จรับเงิน', NULL, '002841062262', '02/05/2025', '6002260385', 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', '34/54 หมู่ 1 ถ.แจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '0-2067-8999', 'บจ.แพรว 888 (สำนักงานใหญ่)', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ จังหวัดกรุงเทพมหานคร 10210', '0105553079712', '0816827908', '10048.99', '40.00', '10586.49', '537.50', '10586.49', '2025-06-17 16:45:33'),
(99, 'ใบกำกับภาษี / ใบเสร็จรับเงิน', NULL, 'IC132172500097', '02/05/2568', NULL, 'บริษัท บุญรอดเทรดดิ้ง จำกัด', 'เลขที่ 99 หมู่ที่ 4 ตำบลละหาร อำเภอบางบัวทอง จังหวัดนนทบุรี 11110', '0105531044614', NULL, 'บริษัท แพรว 888 จำกัด', 'เลขที่ 100/2 หมู่ที่ 2 ถนนแจ้งวัฒนะ ซอยแจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '2710.50', '0.00', '2710.50', '189.74', '2900.24', '2025-06-17 16:45:40'),
(100, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '002301249301', '04-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', 'สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '020678999', '002 033', 'บจ.แพรว 888 สำนักงานใหญ่ 100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '1240.19', '0.00', '1240.19', '86.81', '1327.00', '2025-06-17 16:45:49'),
(101, 'ใบเสร็จรับเงิน', NULL, '2061249257', '04-05-2825', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', 'สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '020678999', '002 033', 'บจ.แพรว 838 สาขานักงานใหญ่ 100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '6901.91', '0.00', '6901.91', '163.09', '7065.00', '2025-06-17 16:46:00'),
(102, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, 'B03225E05023', '05/05/2568', NULL, 'บริษัท สหพัฒนพิบูล จำกัด (มหาชน)', '2156 ถนนเพชรบุรีตัดใหม่ แขวงบางกะปิ เขตห้วยขวาง กรุงเทพฯ 10310', '0107537001421', '66 (0) 2318 0062', 'บริษัท แพรว 888 จำกัด (สำนักงานใหญ่)', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ ตำบล/แขวง ทุ่งสองห้อง เขต/อำเภอ หลักสี่ กทม. 10210', '0105553079712', NULL, '2216.00', '0.00', '2216.00', '155.12', '2371.12', '2025-06-17 16:46:08'),
(103, 'ต้นฉบับใบเสร็จรับเงิน/ต้นฉบับใบกำกับภาษี/ต้นฉบับใบส่งสินค้า', NULL, 'A704287579', '05 พ.ค. 2565', 'A670306539', 'บริษัท ปันสุข ส่งยิ้ม จำกัด (สำนักงานใหญ่)', '74/72 ถนนติวานนท์ ตำบลตลาดขวัญ อำเภอเมืองนนทบุรี จังหวัดนนทบุรี 11000', '0125557022049', '02-968-8200, 092-086-9860', 'บริษัท แพรว 888 จำกัด', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพฯ 10210', '0105553079712', '023733888', '957.00', '0.00', '957.00', '66.99', '1023.99', '2025-06-17 16:46:16'),
(104, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '001467', '18/04/2568', NULL, 'บริษัท เปา กรุ๊ป อินดัสทรี จำกัด', '12 ซอยโกสุมรวมใจ 36 แยก 7 แขวงดอนเมือง เขตดอนเมือง กรุงเทพฯ 10210', '0105559166625', '02-085-2407', 'บริษัท แพรว 888 จำกัด (สำนักงานใหญ่)', '100/2 หมู่ 2 ซอยแจ้งวัฒนะ 10 ถนนแจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร', '0105553079712', NULL, '2897.20', '0.00', '2897.20', '202.80', '3100.00', '2025-06-17 16:46:23'),
(105, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, 'LMRN202505166832', '31/05/2025', 'LMIN202505159703', 'บริษัท ไลน์แมน (ประเทศไทย) จำกัด', 'เลขที่ 195 วัน แบงค็อก ทาวเวอร์ 4 ห้องเลขที่ 2411 - 2412 ชั้น 24 และ\nห้องเลขที่ 2501-2514 ชั้น 25 ถนนวิทยุ แขวงลุมพินี เขตปทุมวัน\nกรุงเทพมหานคร 10330', '0105562160721', NULL, 'บริษัท แพรว 888 จำกัด', 'เลขที่ 100/2 หมู่ที่ 2 ซอย แจ้งวัฒนะ 10 ถนน แจ้งวัฒนะ แขวง\nทุ่งสองห้อง เขต หลักสี่ กรุงเทพมหานคร รหัสไปรษณีย์ 10210', '0105553079712', '0649414629', '22036.29', '0.00', '22036.29', '1441.63', '22036.29', '2025-06-18 08:53:45'),
(106, 'ใบกำกับภาษี/ใบเสร็จรับเงิน', NULL, 'IC132172500122', '30/05/2568', NULL, 'บริษัท บุญรอดเทรดดิ้ง จำกัด', 'เลขที่ 99 หมู่ที่ 4 ตำบลละหาร อำเภอบางบัวทอง จังหวัดนนทบุรี 11110', '0105531044614', NULL, 'บริษัท แพรว 888 จำกัด', 'เลขที่ 100/2 หมู่ที่ 2 ถนนแจ้งวัฒนะ ซอยแจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '2710.50', '0.00', '2710.50', '189.74', '2900.24', '2025-06-18 08:53:52'),
(107, 'ใบส่งของ/ใบเสร็จรับเงิน', NULL, '002841067135', '30/05/2025', '6002732077', 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', 'สำนักงานใหญ่ โทร. 0-2067-8999', '0 10 7 567 00041 4', '0-2067-8999', 'บจ.แพรว 888', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวง ทุ่งสองห้อง เขตหลักสี่ จังหวัดกรุงเทพมหานคร 10210', '0105553079712', '0816827908', '1993.57', '0.00', '1993.57', '0.00', '1993.57', '2025-06-18 08:54:00'),
(108, 'ใบส่งของ', NULL, '241', '30/05/2568', NULL, 'บริษัท บุญรอดเทรดดิ้ง จำกัด (สาขาบางบัวทอง)', 'เลขที่ 99 หมู่ที่ 4 ต.ละหาร อ.บางบัวทอง จ.นนทบุรี 11110', '0105531044614', '02-1944163', 'บริษัท แพรว 888 จำกัด', 'เลขที่ 100/2 หมู่ที่ 2 ถนนแจ้งวัฒนะ ซอยแจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '2710.50', '0.00', '2710.50', '189.74', '2900.24', '2025-06-18 08:54:07'),
(109, 'ใบส่งสินค้า/ใบกำกับภาษี', 'IV2008479', '1', '29/05/68', NULL, 'บริษัท เฮงหลี คอมมิวนิตี้ บิสซิเนส จำกัด', 'เลขที่ 19/9 หมู่ 8 ต.บางคูรัด อ.เมือง จ.ปทุมธานี 12000', '0125546009542', '(02)003-5897', 'บริษัท แพรว 888 จำกัด', '100/2 หมู่ 2 ซ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กทม. 10210', '0105553079712', NULL, '7500.00', '0.00', '7500.00', '525.00', '8025.00', '2025-06-18 08:54:15'),
(110, 'ใบส่งของ/ใบกำกับภาษี/ใบเสร็จรับเงิน', NULL, '002841066924', '29/05/2025', '00068451', 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', 'สำนักงานใหญ่ โทร. 0-2067-8999 เลขประจำตัวผู้เสียภาษีอากร 0 107 567 0004 1 4', '0 107 567 0004 1 4', '0-2067-8999', 'บจ.แพรว 888', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ จังหวัดกรุงเทพมหานคร 10210', '0105553079712', '0816827908', '1500.00', '0.00', '1500.00', '98.13', '1500.00', '2025-06-18 08:54:22'),
(111, 'ใบเสร็จรับเงิน', NULL, '2931299431', '29-05-2023', NULL, 'บริษัท ซีพี แอ็กทีฟค้า จำกัด (สำนักงานใหญ่)', 'สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '02-0578979, 02-5746045, 02-0007850', '002-033', '100/2 ม.2 ถ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '7956.35', '0.00', '7956.35', '225.90', '8182.25', '2025-06-18 08:54:29'),
(112, 'ต้นฉบับใบกำกับภาษี / ต้นฉบับใบส่งสินค้า', NULL, 'TV2505-0152', '27/05/2025', NULL, 'พี.เอส. แอล. สตาร์ เทรดดิ้ง จำกัด (สำนักงานใหญ่)', '1/10-12 ซอยรามคำแหง 187 ถนนรามคำแหง แขวงมีนบุรี เขตมีนบุรี กรุงเทพฯ 10510', '0105553079712', '02-917-5994-6, 089-773-6745', 'บริษัท แพรว 888 จำกัด', '100/2 หมู่ที่ 2 ซ.แจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพฯ 10210', '0105557010407', NULL, '327.10', '0.00', '327.10', '22.90', '350.00', '2025-06-18 08:54:37'),
(113, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '8M00000067', '27/05/25', NULL, 'บริษัท โรงงานผลิตภัณฑ์อาหารไทย จำกัด', 'เลขที่ 42/1 หมู่ที่ 2 ถนนเพชรเกษม ต.อ้อมใหญ่ อ.สามพราน จ.นครปฐม', '0105515002287', '02-8115101-6, 02-8116210-18', 'บริษัท แพรว 888 จำกัด (สำนักงานใหญ่)', '100/2 หมู่ 2 ซ.แจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพฯ 10210', '0105553079712', '081-6827908', '1995.54', '374.46', '1995.54', '139.69', '2135.23', '2025-06-18 08:54:45'),
(114, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '2071295549', '27-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', '34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '020678999', '002 033', 'บจ.แพรว 888 สำนักงานใหญ่ 100/2 ม.2 ซ.แจ้งวัฒนะ10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', NULL, NULL, '8981.77', '0.00', '8981.77', '342.48', '9324.25', '2025-06-18 08:54:53'),
(115, 'ใบกำกับสินค้า/ใบกำกับภาษี', NULL, 'IV6805271', '26/05/68', NULL, 'บริษัท โอเมก้า กรุ๊ป คอร์ปอเรชั่น จำกัด', '201 ซอยโชคชัย 4 ซอย 54 ถนนโชคชัย 4 แขวงลาดพร้าว เขตลาดพร้าว กรุงเทพฯ 10230', '0105559043973', '(662) 530-6357', 'บริษัท แพรว 888 จำกัด', 'เลขที่ 100/2 หมู่ที่ 2 ซอยแจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', '081-682-7908', '3000.00', '0.00', '3000.00', '210.00', '3210.00', '2025-06-18 08:55:01'),
(116, 'ต้นฉบับใบกำกับภาษี/ใบส่งของ', NULL, 'IV6805-119', '26/05/68', NULL, 'บริษัท เกษมลิเคอร์ จำกัด', '60/57 ซอยประเสริฐมนูกิจ 27 ถนนประเสริฐมนูกิจ แขวงจรเข้บัว เขตลาดพร้าว กรุงเทพมหานคร 10230', '0105542042073', '02-7348926, 02-3782605, 081-8215187', 'บริษัท แพรว 888 จำกัด', '100/2 หมู่ 2 ซ.แจ้งวัฒนะ 10 ถนนแจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กทม.', '0105553079712', NULL, '12200.00', '0.00', '12200.00', '798.13', '12200.00', '2025-06-18 08:55:09'),
(117, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, 'pos25002071291495', '25-05-2025', NULL, 'บริษัท ซีพี แอ๊พคร้า จำกัด (มหาชน)', 'สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '020678999', 'บจ.แพรว 888 สำนักงานใหญ่', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '8389.25', '0.00', '8389.25', '466.25', '8855.50', '2025-06-18 08:55:20'),
(118, 'ต้นฉบับใบเสร็จรับเงิน/ต้นฉบับใบกำกับภาษี/ต้นฉบับใบส่งสินค้า', NULL, 'A704288770', '22 พ.ค. 2025', 'A670307777', 'บริษัท ปันสุข ส่งยิ้ม จำกัด (สำนักงานใหญ่)', '74/72 ถนนติวานนท์ ตำบลตลาดขวัญ อำเภอเมืองนนทบุรี จังหวัดนนทบุรี 11000', '0125557022040', '02-968-8200, 092-985-9850', 'บริษัท แพรว 888 จำกัด', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพฯ 10210', '0105553079712', '02573588', '1595.00', '0.00', '1595.00', '111.65', '1706.65', '2025-06-18 08:55:29'),
(119, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '002031285526', '22-05-2025', NULL, 'บริษัท แม็คโคร จำกัด (มหาชน)', 'สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '020678999', '002 033', NULL, NULL, NULL, '5764.57', '0.00', '5764.57', '233.68', '5998.25', '2025-06-18 08:55:35'),
(120, 'ใบเสร็จรับเงิน', NULL, '02061285231', '22-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', 'สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '02-0007851-60', '002 033', 'บจ. แพรว 888 สำนักงานใหญ่ 100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '369.50', '0.00', '369.50', '0.00', '369.50', '2025-06-18 08:55:43'),
(121, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '50000142846', '21/05/2025', NULL, 'บริษัท ฟู้ดแลนด์ซุปเปอร์มาร์เก็ต จำกัด', '111/100 หมู่ 4 อาคารหลักสี่ ชั้น ชั้นล่าง ถนนแจ้งวัฒนะ แขวงตลาดบางเขน เขตหลักสี่ กรุงเทพมหานคร 10210', '0105515001549', '02-5760606', 'บริษัท แพรว 888 จำกัด', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพฯ 10210', '0105553079712', '02-5755888', '1281.00', '390.00', '1671.00', '109.32', '1671.00', '2025-06-18 08:55:54'),
(122, 'ใบเสร็จรับเงิน', NULL, 'TFW/2025/05/0553', '21/05/2025', 'MISO202505/0043', 'THE FOODWORKS CO., LTD.', '2532 Trok Nakkhat, Rama 3 Road, Bang Kho Laem, Bangkok 10120', '0105553079712', NULL, 'บริษัท แพรว 888 จำกัด', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', NULL, NULL, '8644.90', '0.00', '8644.90', '605.14', '9250.04', '2025-06-18 08:56:02'),
(123, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '02051280106', '20-05-2025', NULL, 'บริษัท บีพี แอ็กซ์ตร้า จำกัด (มหาชน)', 'สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '020678999', NULL, NULL, NULL, NULL, '5823.74', '0.00', '5823.74', '278.76', '6102.50', '2025-06-18 08:56:08'),
(124, 'ใบส่งของ/ใบกำกับภาษี/ใบเสร็จรับเงิน', NULL, '002841065331', '20/05/2025', '6002568182', 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', '34/54 หมู่ 1 ถ.แจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0 10 7 567 00041 4', '0-2067-8999', 'บจ.แพรว 888', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ จังหวัดกรุงเทพมหานคร 10210', '0105553079712', '0816827908', '4661.59', '0.00', '4831.68', '170.09', '4831.68', '2025-06-18 08:56:17'),
(125, 'ใบเสร็จรับเงิน/ใบกำกับภาษี/ใบรับมัดจำสินค้า', 'MDP0000030376', NULL, '18/05/2025', NULL, 'บริษัท สยามพารากอน รีเทล จำกัด', '991/1 ถนนพระราม 1 แขวงปทุมวัน เขตปทุมวัน กรุงเทพมหานคร 10330', '0105553079712', '02-6901000', 'บริษัท แพรว 888 จำกัด', '100/2 หมู่ที่ 2 ซอยแจ้งวัฒนะ 10 ถนนแจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105544113032', '+02-5755888', '8990.00', '1000.00', '7990.00', '522.71', '7990.00', '2025-06-18 08:56:26'),
(126, 'ใบเสร็จรับเงิน', NULL, '002041280752', '05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', '34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '02-0007851-60', 'บจ.แพรว 888', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพฯ 10210', '0105553079712', NULL, '356.50', '0.00', '356.50', '0.00', '356.50', '2025-06-18 08:56:35'),
(127, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '002031281272', '20-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', '34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '020678999', '002 033', '100/2 ม.2 ซ.แจ้งวัฒนะ10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '3149.62', '0.00', '3149.62', '112.13', '3261.75', '2025-06-18 08:56:42'),
(128, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, 'E1567767095', '18/5/2568', NULL, 'การประปานครหลวง', '400 ถนนประชาชื่น ทุ่งสองห้อง หลักสี่ กรุงเทพฯ 10210', '0994000165463', NULL, 'บริษัท แพรว 888 จำกัด', '100/2 ม.2 ซอย แจ้งวัฒนะ 10 ถนน แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '3660.48', '0.00', '3660.48', '256.23', '3916.71', '2025-06-18 08:56:49'),
(129, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '02071277278', '18-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', 'สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '020678999', 'บจ.แพรว 888', '100/2 ม.2 ซ.แจ้งวัฒนะ10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '6863.87', '0.00', '6863.87', '366.88', '7230.75', '2025-06-18 08:56:57'),
(130, 'ใบเสร็จรับเงิน', NULL, '002031277006', '18-05-2025', NULL, 'บริษัท ซีพี แอคตร้า จำกัด (มหาชน)', 'สำนักงานใหญ่ โทร. 080-789333 เลขประจำตัวผู้เสียภาษีอากร 0107567000414 สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '080-789333', '002 033', 'บจ.แพรว 888 สำนักงานใหญ่ 100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '79.00', '0.00', '79.00', '0.00', '79.00', '2025-06-18 08:57:05'),
(131, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '002301277784', '18-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', '34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '020678999', '002 033', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '2595.33', '0.00', '2595.33', '181.67', '2777.00', '2025-06-18 08:57:14'),
(132, 'ใบเสร็จรับเงิน', NULL, '002031278599', '15-05-2025', NULL, 'makro', 'สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '02-0678999', 'บริษัท ซีพี แอ๊กตร้า จรทัด (มหท)', 'บจ.แพรว 888 สาขานักงานใหญ่ 100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '5941.54', '0.00', '5941.54', '171.21', '6112.75', '2025-06-18 08:57:21'),
(133, 'ใบส่งของ/ใบกำกับภาษี/ใบเสร็จรับเงิน', NULL, '002841064307', '14/05/2025', '6002463082', 'บมจ.ซีพี แอ็กซ์ตร้า สาขาแจ้งวัฒนะ', '34/54 หมู่ 1 ถ.แจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '0-2067-8999', 'บจ.แพรว 888 (สำนักงานใหญ่)', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ จังหวัดกรุงเทพมหานคร 10210', '0105553079712', '0816827908', '7980.86', '0.00', '7980.86', '407.57', '8388.43', '2025-06-18 08:57:31'),
(134, 'ต้นฉบับ - ใบกำกับภาษี', '009', '1432938141', '12.05.2025', NULL, 'บริษัท ไทยน้ำทิพย์ คอร์ปอเรชั่น จำกัด (มหาชน)', 'อาคารคลังสินค้าบางขะแยง 55 หมู่ที่ 2 ถนนกรุงเทพ-ปทุมธานี ต.บางขะแยง อ.เมืองปทุมธานี จ.ปทุมธานี 12000', '0107568000027', '0-2598-2500-99', 'บจก. แพรว 888', '100/2 หมู่ 2 ซ.แจ้งวัฒนะซอย 10 ถนนแจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '501858785', NULL, '1441.98', '174.79', '1267.19', '100.94', '1542.92', '2025-06-18 08:57:39'),
(135, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '002301259483', '09-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', 'สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '02-0007851-60', '002 033', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '2482.24', '0.00', '2482.24', '173.76', '2656.00', '2025-06-18 08:57:47'),
(136, 'ใบส่งของ', NULL, '241', '10/05/2568', NULL, 'บริษัท บุญรอดเทรดดิ้ง จำกัด (สาขาบางป่าทอง)', 'เลขที่ 99 หมู่ที่ 4 ต.ละหาร อ.บางบัวทอง จ.นนทบุรี 11110', '0105531044614', '02-1944163', 'บริษัท แพรว 888 จำกัด', 'เลขที่ 100/2 หมู่ที่ 2 ถนนแจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '2710.50', '0.00', '2710.50', '189.74', '2900.24', '2025-06-18 08:57:55'),
(137, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '001498', '09/05/2568', NULL, 'บริษัท เปา กรุ๊ป อินดัสทรี จำกัด', '12 ซอยโกสุมรวมใจ 36 แยก 7 แขวงดอนเมือง เขตดอนเมือง กรุงเทพมหานคร 10210', '0105559166625', '02-085-2407', 'บริษัท แพรว 888 จำกัด(สำนักงานใหญ่)', '100/2 หมู่ 2 ซอยแจ้งวัฒนะ 10 ถนนแจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร', '0105553079712', NULL, '2897.20', '0.00', '2897.20', '202.80', '3100.00', '2025-06-18 08:58:02'),
(138, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '002051258835', '09-05-2025', NULL, 'บริษัท ซีพี แอ็กตร้า จำกัด (มหาชน)', 'สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '02-0007851-60', 'บจ.แพรว 888', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', NULL, NULL, '9317.64', '0.00', '9317.64', '402.86', '9720.50', '2025-06-18 08:58:09'),
(139, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '202081256839', '08-05-2025', NULL, 'บริษัท ซีพี แอ็กตร้า จำกัด (มหาชน)', 'สาขาที่ 00002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '02-0007851-60', '002 033', 'บจ.แพรว 888 สาขานักงานใหญ่ 100/2 ม.2 ซ.แจ้งวัฒนะ10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '6186.79', '0.00', '6186.79', '91.46', '6278.25', '2025-06-18 08:58:16'),
(140, 'ต้นฉบับใบกำกับภาษี/ใบส่งของ', NULL, 'HOR6800760', '07/05/68', NULL, 'บริษัท ถั่วฮะเส็ง ฟู้ดโปรดักส์ จำกัด', '26/12 หมู่ที่ 2 ตำบลทรงคนอง อำเภอสามพราน จังหวัดนครปฐม 73210', '0105534120206', '02009-5655-7', NULL, '100/2 หมู่ที่ 2 ถนนแจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', '063-854-8266, 02-575-5888', '6028.00', '0.00', '6028.00', '394.36', '6422.36', '2025-06-18 08:58:25'),
(141, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', NULL, '00503401204', '7 พฤษภาคม 2568', NULL, 'การไฟฟ้านครหลวง', 'อาคารวัฒนวิภาส เลขที่ 1192 ถนนพระรามที่ 4 แขวงคลองเตย เขตคลองเตย กรุงเทพมหานคร 10110', '0994000165200', NULL, 'บริษัทแพรว 888 จำกัด', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '28103.88', '0.00', '28103.88', '1967.27', '30071.15', '2025-06-18 08:58:32'),
(142, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '12135261', '07/05/2025', NULL, 'บมจ. ไทยเทพรส สำนักงานใหญ่', '208 หมู่ 6 ถนนท้ายบ้าน ต.ท้ายบ้าน อ.เมือง จ.สมุทรปราการ 10280', '0107536001265', '027034444', 'บริษัท แพรว 888 จำกัด', '100/2 หมู่ที่ 2 ซ.แจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพฯ 10210', '0105553079712', NULL, '3808.44', '0.00', '3808.44', '266.59', '4075.03', '2025-06-18 08:58:40'),
(143, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '22081252627', '06-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', '34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '02-0007851-60', '002 033', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', NULL, NULL, '6248.11', '76.00', '6248.11', '294.39', '6542.50', '2025-06-18 08:58:46'),
(144, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', NULL, '2081252626', '06-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', '34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '020678999', '002 033', 'บจ.แพรว 888 สานักงานใหญ่ 100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', NULL, NULL, '182.24', '0.00', '182.24', '12.76', '195.00', '2025-06-18 08:58:53'),
(145, 'ต้นฉบับใบเสร็จรับเงิน/ต้นฉบับใบกำกับภาษี/ต้นฉบับใบส่งสินค้า', NULL, 'A704287579', '05 พ.ค. 2025', 'A670306539', 'บริษัท ปันสุข ส่งยิ้ม จำกัด (สำนักงานใหญ่)', '74/72 ถนนติวานนท์ ตำบลตลาดขวัญ อำเภอเมืองนนทบุรี จังหวัดนนทบุรี 11000', '0125557022040', '02-968-8200, 092-985-9850', 'บริษัท แพรว 888 จำกัด', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพฯ 10210', '0105553079712', '025755888', '957.00', '0.00', '957.00', '66.99', '1023.99', '2025-06-18 08:59:01'),
(146, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, 'B03225E05023', '05/05/2568', NULL, 'บริษัท สหพัฒนพิบูล จำกัด (มหาชน)', '2156 ถนนเพชรบุรีตัดใหม่ แขวงบางกะปิ เขตห้วยขวาง กรุงเทพฯ 10310', '0107537001421', '092-380-3888', 'บริษัท แพรว 888 จำกัด (สำนักงานใหญ่)', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ ตำบล/แขวง ทุ่งสองห้อง เขต/อำเภอ หลักสี่ กทม. 10210', '0105553079712', NULL, '2216.00', '0.00', '2216.00', '155.12', '2371.12', '2025-06-18 08:59:09'),
(147, 'ใบเสร็จรับเงิน / ใบกำกับภาษี', NULL, '02061249257', '04-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', 'สาขา 20002 สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '02-0007851-60', '002 033', NULL, NULL, NULL, '6901.91', '0.00', '4572.00', '163.09', '7065.00', '2025-06-18 08:59:21'),
(148, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '002301249301', '04-05-2025', NULL, 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', '34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '020678999', '002 033', 'บจ.แพรว 888 สำนักงานใหญ่ 100/2 ม.2 ซ.แจ้งวัฒนะ10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '1240.19', '0.00', '1240.19', '86.81', '1327.00', '2025-06-18 08:59:29'),
(149, 'ใบกำกับภาษี / ใบเสร็จรับเงิน', NULL, 'IC132172500097', '02/05/2568', NULL, 'บริษัท บุญรอดเทรดดิ้ง จำกัด', 'เลขที่ 99 หมู่ที่ 4 ตำบลละหาร อำเภอบางบัวทอง จังหวัดนนทบุรี 11110', '0105531044614', NULL, 'บริษัท แพรว 888 จำกัด', 'เลขที่ 100/2 หมู่ที่ 2 ถนนแจ้งวัฒนะ ซอยแจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '2710.50', '0.00', '2710.50', '189.74', '2900.24', '2025-06-18 08:59:38'),
(150, 'ใบส่งของ/ใบกำกับภาษี/ใบเสร็จรับเงิน', NULL, '002841062262', '02/05/2025', '6002260385', 'บริษัท ซีพี แอ็กซ์ตร้า จำกัด (มหาชน)', 'บมจ.ซีพี แอ็กซ์ตร้า สาขาแจ้งวัฒนะ\n34/54 หมู่ 1 ถ.แจ้งวัฒนะ\nต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี\n11120', '0107567000414', '0-2067-8999', 'บจ.แพรว 888 (สำนักงานใหญ่)', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่\nจังหวัดกรุงเทพมหานคร 10210', '0105553079712', '0816827908', '10048.99', '40.00', '10586.49', '537.50', '10586.49', '2025-06-18 08:59:48'),
(151, 'ใบกำกับภาษี/ใบเสร็จรับเงิน', NULL, '148210', '02/05/2025', NULL, 'บริษัท โฮม โปรดักส์ เซ็นเตอร์ จำกัด (มหาชน)', '126 ถนนพหลโยธิน ตำบลประชาธิปัตย์ อำเภอธัญบุรี จังหวัด ปทุมธานี 12130', '0107544000043', '1284', 'บริษัท แพรว 888 จำกัด', 'เลขที่ 100/2 หมู่ 2 ถนน แจ้งวัฒนะ แขวง ทุ่งสองห้อง เขต หลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '285.98', '0.00', '285.98', '20.02', '306.00', '2025-06-18 08:59:56'),
(152, 'ใบเสร็จรับเงิน', NULL, '680002272', '02/05/68', NULL, 'บริษัท ดิสโพซะเบิล กูตส์ ซัพพลาย จำกัด', '54/5 ม.6 ต.คลองพระอุดม อ.ปากเกร็ด จ.นนทบุรี 11120', '0128534001908', '0 2159 8130-32, 08 9177 8600 or 08 6374 3648', 'บริษัท แพรว 888 จำกัด', '100/2 ม.2 ซอยแจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กทม. 10210', '0105553079712', '0 2575 5888', '2595.00', '0.00', '2595.00', '181.65', '2776.65', '2025-06-18 09:00:03'),
(153, 'ใบส่งของ', NULL, '241', '02/05/2568', NULL, 'บริษัท บุญรอดเทรดดิ้ง จำกัด (สาขาบางบัวทอง)', 'เลขที่ 99 หมู่ที่ 4 ต.ละหาร อ.บางบัวทอง จ.นนทบุรี 11110', '0105531044614', '02-1944163', 'บริษัท แพรว 888 จำกัด', 'เลขที่ 100/2 หมู่ 2 ถนนแจ้งวัฒนะ ซอยแจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '2710.50', '0.00', '2710.50', '189.74', '2900.24', '2025-06-18 09:00:10'),
(154, 'ใบเสร็จรับเงิน ใบกำกับภาษี', NULL, '002141242445', '01-05-2025', NULL, 'บริษัท ซีพี แอ๊กตร้า จำกัด (มหาชน)', 'สาขาแจ้งวัฒนะ : 34/54 หมู่ที่ 1 ถนนแจ้งวัฒนะ ต.คลองเกลือ อ.ปากเกร็ด จ.นนทบุรี 11120', '0107567000414', '02-0007851-60', '002 033', 'บจ.แพรว 888 สํานักงานใหญ่ 100/2 ม.2 ซ.แจ้งวัฒนะ 10 แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร 10210', '0105553079712', NULL, '8323.91', '0.00', '8323.91', '269.34', '8593.25', '2025-06-18 09:00:16'),
(155, 'ใบเสร็จรับเงิน/ใบกำกับภาษี', NULL, '001467', '18/04/2568', NULL, 'บริษัท เปา กรุ๊ป อินดัสทรี จำกัด', '12 ซอยโกสุมรวมใจ 36 แยก 7 แขวงดอนเมือง เขตดอนเมือง กรุงเทพมหานคร 10210', '0105559166625', '02-085-2407', 'บริษัทแพรว 888 จำกัด(สำนักงานใหญ่)', '100/2 หมู่2 ซอยแจ้งวัฒนะ10 ถนนแจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพมหานคร', '0105553079712', NULL, '2897.20', '0.00', '2897.20', '202.80', '3100.00', '2025-06-18 09:00:24'),
(156, 'ใบนำฝากเงิน/ใบสรุปยอดขายบัตรเครดิต/ใบกำกับภาษี/ใบเสร็จรับเงิน', NULL, '253105200329', '31/05/2025', NULL, 'ธนาคารไทยพาณิชย์ จำกัด (มหาชน)', '9 ถนนรัชดาภิเษก แขวงจตุจักร เขตจตุจักร กรุงเทพฯ 10900', '0107536000102', NULL, 'บริษัท แพรว 888 จำกัด', '100/2 ม.2 ซ.แจ้งวัฒนะ 10 ถ.แจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพฯ 10210', '0105553079712', NULL, '14432.00', '330.53', '14078.33', '23.14', '14078.33', '2025-06-19 09:15:00');

-- --------------------------------------------------------

--
-- Table structure for table `ocr_invoice_items`
--

CREATE TABLE `ocr_invoice_items` (
  `id` int(11) NOT NULL,
  `invoice_id` int(11) DEFAULT NULL,
  `item_no` varchar(10) DEFAULT NULL,
  `item_code` varchar(100) DEFAULT NULL,
  `item_name` varchar(255) DEFAULT NULL,
  `item_unit` int(11) DEFAULT NULL,
  `item_unit_cost` decimal(10,2) DEFAULT NULL,
  `item_total_cost` decimal(10,2) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `ocr_invoice_items`
--

INSERT INTO `ocr_invoice_items` (`id`, `invoice_id`, `item_no`, `item_code`, `item_name`, `item_unit`, `item_unit_cost`, `item_total_cost`) VALUES
(152, 26, '1', NULL, 'ถุงพลาสติกLDPE-A/เบอร์6 34+4x30x100', 0, '52.00', '22100.00'),
(153, 26, '2', NULL, 'ถุงพลาสติกLDPE-A/เบอร์4 34+4x40x100', 0, '52.00', '15600.00'),
(154, 26, '3', NULL, 'ถุงพลาสติกLDPE-A 18x24x100', 0, '52.00', '18200.00'),
(155, 27, '1', NULL, 'ถุงพลาสติกLDPE-A/เบอร์6 34+4x30x100', 0, '52.00', '29900.00'),
(159, 30, '1', NULL, 'ถุงพลาสติก LDPE-A/เบอร์ 6 34+4x30x100', 0, '52.00', '29900.00'),
(160, 31, '1', NULL, 'ถุงพลาสติกLDPE-A/เบอร์6 34+4x30x100', 0, '52.00', '22100.00'),
(161, 31, '2', NULL, 'ถุงพลาสติกLDPE-A/เบอร์4 34+4x40x100', 0, '52.00', '15600.00'),
(162, 31, '3', NULL, 'ถุงพลาสติกLDPE-A 18x24x100', 0, '52.00', '18200.00'),
(165, 34, '1', NULL, 'ถุงพลาสติกLDPE-A/เบอร์4 34+4x40x100', 0, '52.00', '12324.00'),
(166, 34, '2', NULL, 'ถุงพลาสติกLDPE-A 18x24x100', 0, '52.00', '5720.00'),
(167, 35, '1', NULL, 'ถุงพลาสติกLDPE-A/เบอร์6 34+4x30x100', 0, '52.00', '22100.00'),
(168, 35, '2', NULL, 'ถุงพลาสติกLDPE-A/เบอร์4 34+4x40x100', 0, '52.00', '15600.00'),
(169, 35, '3', NULL, 'ถุงพลาสติกLDPE-A 18x24x100', 0, '52.00', '18200.00'),
(170, 36, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '12000.00'),
(171, 36, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(172, 36, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, NULL),
(173, 36, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(174, 36, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(175, 36, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(176, 37, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', 1, '11500.00', '11500.00'),
(177, 37, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(178, 37, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, NULL),
(179, 37, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(180, 37, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(181, 37, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(182, 37, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', 1, '11500.00', '11500.00'),
(183, 38, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '10500.00'),
(184, 38, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(185, 38, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, NULL),
(186, 38, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(187, 38, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(188, 38, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(189, 38, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '10500.00'),
(190, 39, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '11500.00'),
(191, 39, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(192, 39, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, NULL),
(193, 39, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(194, 39, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(195, 39, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(196, 39, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '11500.00'),
(197, 40, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, NULL),
(198, 40, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(199, 40, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '6339.25'),
(200, 40, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, '100.00'),
(201, 40, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(202, 40, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(203, 40, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, NULL),
(204, 41, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, NULL),
(205, 41, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(206, 41, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '2296.26'),
(207, 41, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, '100.00'),
(208, 41, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(209, 41, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(210, 41, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, NULL),
(211, 42, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, NULL),
(212, 42, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(213, 42, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '2054.21'),
(214, 42, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, '100.00'),
(215, 42, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(216, 42, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(217, 42, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, NULL),
(218, 43, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, NULL),
(219, 43, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(220, 43, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '2328.97'),
(221, 43, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, '100.00'),
(222, 43, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(223, 43, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(224, 43, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, NULL),
(225, 44, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1250.00'),
(226, 44, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '942.06'),
(227, 44, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '5000.00'),
(228, 45, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1250.00', '1250.00'),
(229, 45, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '93.45', '93.45'),
(230, 45, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '1426.17', '1426.17'),
(231, 45, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, '100.00', '100.00'),
(232, 45, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, '0.00', '0.00'),
(233, 45, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, '0.00', '0.00'),
(234, 45, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '4000.00', '4000.00'),
(235, 46, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1250.00', '1250.00'),
(236, 46, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '93.45', '93.45'),
(237, 46, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '1190.65', '1190.65'),
(238, 46, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(239, 46, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(240, 46, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(241, 46, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '4500.00', '4500.00'),
(242, 47, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1250.00'),
(243, 47, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, '37.38'),
(244, 47, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '2270.09'),
(245, 47, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(246, 47, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(247, 47, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(248, 47, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '6000.00'),
(249, 48, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1250.00'),
(250, 48, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(251, 48, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, NULL),
(252, 48, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(253, 48, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(254, 48, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(255, 48, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '5000.00'),
(256, 49, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1250.00'),
(257, 49, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, '112.14'),
(258, 49, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '1838.32'),
(259, 49, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(260, 49, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(261, 49, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(262, 49, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '4700.00'),
(263, 50, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1250.00'),
(264, 50, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, '18.69'),
(265, 50, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '1216.82'),
(266, 50, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(267, 50, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(268, 50, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(269, 50, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '6000.00'),
(270, 51, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1200.00', '1200.00'),
(271, 51, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '37.38', '37.38'),
(272, 51, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '660.75', '660.75'),
(273, 51, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(274, 51, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(275, 51, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(276, 51, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '4400.00', '4400.00'),
(277, 52, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1250.00'),
(278, 52, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(279, 52, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, NULL),
(280, 52, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, '100.00'),
(281, 52, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(282, 52, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(283, 52, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '4500.00'),
(284, 53, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1200.00'),
(285, 53, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, '93.45'),
(286, 53, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '562.62'),
(287, 53, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(288, 53, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(289, 53, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(290, 53, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '4500.00'),
(291, 54, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1200.00', '1200.00'),
(292, 54, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '56.07', '56.07'),
(293, 54, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '2191.59', '2191.59'),
(294, 54, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, '100.00', '100.00'),
(295, 54, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, '0.00', '0.00'),
(296, 54, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, '0.00', '0.00'),
(297, 54, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '4500.00', '4500.00'),
(298, 55, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1100.00', '1100.00'),
(299, 55, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '56.07', '56.07'),
(300, 55, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '994.39', '994.39'),
(301, 55, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(302, 55, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(303, 55, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(304, 55, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '4400.00'),
(305, 56, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1200.00'),
(306, 56, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '1583.18'),
(307, 56, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '4400.00'),
(308, 57, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1250.00', '1250.00'),
(309, 57, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '542.01', '542.01'),
(310, 57, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '2512.15', '2512.15'),
(311, 57, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, '100.00', '100.00'),
(312, 57, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, '0.00', '0.00'),
(313, 57, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, '0.00', '0.00'),
(314, 57, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '4000.00', '4000.00'),
(315, 58, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1250.00', '1250.00'),
(316, 58, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '74.76', '74.76'),
(317, 58, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '1321.50', '1321.50'),
(318, 58, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(319, 58, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(320, 58, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(321, 58, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '4000.00', '4000.00'),
(322, 59, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1250.00', '1250.00'),
(323, 59, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '74.00', '74.00'),
(324, 59, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '1949.00', '1949.53'),
(325, 59, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(326, 59, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(327, 59, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(328, 59, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '4500.00'),
(329, 60, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1250.00', '1250.00'),
(330, 60, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '56.00', '56.07'),
(331, 60, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '2060.00', '2060.75'),
(332, 60, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(333, 60, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(334, 60, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(335, 60, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '4000.00', '4000.00'),
(336, 61, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1250.00'),
(337, 61, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(338, 61, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '785.05'),
(339, 61, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(340, 61, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(341, 61, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(342, 61, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '4500.00'),
(343, 62, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1250.00', '1250.00'),
(344, 62, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '56.07', '56.07'),
(345, 62, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '1157.94', '1157.94'),
(346, 62, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(347, 62, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(348, 62, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(349, 62, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '4000.00', '4000.00'),
(350, 63, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '2000.00'),
(351, 63, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(352, 63, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, NULL),
(353, 63, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, '100.00'),
(354, 63, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(355, 63, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(356, 63, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '8000.00'),
(357, 64, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '2000.00', '2000.00'),
(358, 64, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '242.97', '242.97'),
(359, 64, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '3513.08', '3513.08'),
(360, 64, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, '100.00', '100.00'),
(361, 64, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(362, 64, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(363, 64, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '8000.00', '8000.00'),
(364, 65, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '3000.00'),
(365, 65, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(366, 65, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '1962.62'),
(367, 65, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, '100.00'),
(368, 65, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(369, 65, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(370, 65, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '8000.00'),
(371, 66, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1200.00'),
(372, 66, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, '130.83'),
(373, 66, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '1596.26'),
(374, 66, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(375, 66, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(376, 66, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(377, 66, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, NULL),
(378, 67, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1200.00', '1200.00'),
(379, 67, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '56.07', '56.07'),
(380, 67, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '1099.07', '1099.07'),
(381, 67, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(382, 67, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(383, 67, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(384, 67, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, NULL),
(385, 68, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1250.00'),
(386, 68, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(387, 68, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '1524.30'),
(388, 68, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(389, 68, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(390, 68, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(391, 68, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '6000.00'),
(392, 69, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1250.00', '1250.00'),
(393, 69, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '130.83', '130.83'),
(394, 69, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '2499.07', '2499.07'),
(395, 69, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, '100.00', '100.00'),
(396, 69, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, '0.00', '0.00'),
(397, 69, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, '0.00', '0.00'),
(398, 69, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '4500.00', '4500.00'),
(399, 70, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1250.00', '1250.00'),
(400, 70, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '37.38', '37.38'),
(401, 70, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '1471.96', '1471.96'),
(402, 70, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(403, 70, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(404, 70, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(405, 70, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '4500.00', '4500.00'),
(406, 71, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '2500.00'),
(407, 71, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, '1270.90'),
(408, 71, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '4919.63'),
(409, 71, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, '100.00'),
(410, 71, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(411, 71, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(412, 71, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '8000.00'),
(413, 72, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '2750.00'),
(414, 72, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(415, 72, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, NULL),
(416, 72, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, '100.00'),
(417, 72, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(418, 72, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(419, 72, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '8000.00'),
(420, 73, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1250.00'),
(421, 73, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(422, 73, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, NULL),
(423, 73, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(424, 73, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(425, 73, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(426, 73, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '6000.00'),
(427, 74, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1500.00'),
(428, 74, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(429, 74, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '896.26'),
(430, 74, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(431, 74, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(432, 74, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(433, 74, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '6000.00'),
(434, 75, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '3500.00'),
(435, 75, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, NULL),
(436, 75, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '3002.80'),
(437, 75, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(438, 75, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(439, 75, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(440, 75, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '8000.00'),
(441, 76, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, '1500.00', '1500.00'),
(442, 76, '2', NULL, 'ค่าน้ำประปา / Water', NULL, '18.69', '18.69'),
(443, 76, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, '451.40', '451.40'),
(444, 76, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(445, 76, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(446, 76, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(447, 76, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, '6000.00', '6000.00'),
(448, 77, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1100.00'),
(449, 77, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, '56.07'),
(450, 77, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '994.39'),
(451, 77, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, NULL),
(452, 77, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, NULL),
(453, 77, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, NULL),
(454, 77, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '4400.00'),
(455, 78, '1', NULL, 'ค่าเช่าเฟอร์นิเจอร์ / เดือน', NULL, NULL, '1250.00'),
(456, 78, '2', NULL, 'ค่าน้ำประปา / Water', NULL, NULL, '37.38'),
(457, 78, '3', NULL, 'ค่าไฟฟ้า / Electricity', NULL, NULL, '948.60'),
(458, 78, '4', NULL, 'ค่าโทรศัพท์ / Telephone', NULL, NULL, '100.00'),
(459, 78, '5', NULL, 'ค่าบำรุงรักษาและค่าบริการ / Maintenance Fee & Service', NULL, NULL, '0.00'),
(460, 78, '6', NULL, 'ค่าใช้จ่ายอื่น ๆ / Others', NULL, NULL, '0.00'),
(461, 78, '7', NULL, 'ค่าเช่าห้อง / Rent as of เดือน / month', NULL, NULL, '4500.00'),
(462, 79, '1', '8850304011972', '3M ถุงมือยาง SIZE L', 2, '58.00', '116.00'),
(463, 79, '2', '8859103302175', 'พริกสดน้ำส้มสายชู 700 มล.', 2, '13.00', '26.00'),
(464, 79, '3', '8851495002411', 'ทีโพล์เพียว500ซีซีP3', 1, '67.00', '67.00'),
(465, 79, '4', '8851548042098', 'Vpro สายTV(2ระบบ)2.5m .V2LG', 1, '109.00', '109.00'),
(466, 79, '5', '8851023062962', 'ปากกาลูกลื่น0.38 นง แดง แพ็ค2', 1, '18.00', '18.00'),
(467, 79, '6', '8858741720266', 'ดั๊บเบิ้ล เอ เทปลบคำผิดแบบกด', 2, '49.00', '49.00'),
(468, 79, '7', '8851552110004', 'ลวดเย็บMAX 1000ตัว35-1M A', 1, '26.00', '26.00'),
(469, 81, '1', 'STARLED12V 5W/3K', 'STARLED 12V 5W /3K LED 12', 0, '65.43', '1308.60'),
(470, 82, '1', 'CS-YN12YKT/CU-YN12YKT', 'PANASONIC ชนิดติดผนัง ระบบปกติ รับประกันคอม 5 ปี อะไหล่ 1 ปี', 0, '13400.00', '13400.00'),
(471, 82, '2', NULL, 'ค่าท่อน้ำยาและวัสดุอุปกรณ์ส่วนที่เกินจากระยะ 4 เมตร เกินมา 2.50 เมตร', 0, '750.00', '1875.00'),
(472, 83, '1', NULL, 'ค่าบริการเชื่อมท่อน้ำร้อน', 0, '1000.00', '1000.00'),
(473, 83, '2', NULL, 'ค่าบริการล้างทำความสะอาดเครื่องปรับอากาศ', 0, '500.00', '1500.00'),
(474, 84, '1', 'C812', 'ราวแขวนผ้า สีขาว', 0, '550.00', '550.00'),
(475, 85, NULL, NULL, 'ค่าไฟฟ้า', 16000, '61995.35', '61995.35'),
(476, 86, NULL, NULL, 'ค่าน้ำและค่าบริการ', NULL, '5368.50', '5368.50'),
(477, 87, NULL, NULL, 'ค่าบริการ', NULL, '642.00', '642.00'),
(478, 88, '1', '104531054086', 'ค่าบริการ - TOT TEL. 0-2665-6196', NULL, '107.00', '107.00'),
(479, 88, '2', '104531054085', 'ค่าบริการ - TOT TEL. 0-2665-6725', NULL, '107.00', '107.00'),
(480, 88, '3', '104531001592', 'ค่าบริการ - TOT TEL. 0-2665-6452', NULL, '107.00', '107.00'),
(481, 88, '4', '104531001590', 'ค่าบริการ - TOT TEL. 0-2665-6451', NULL, '107.00', '107.00'),
(482, 88, '5', '104531075295', 'ค่าบริการ - TOT TEL. 0-2665-6195', NULL, '107.00', '107.00'),
(483, 88, '6', '104531075294', 'ค่าบริการ - TOT TEL. 0-2665-6000', NULL, '107.00', '107.00'),
(484, 89, '1', '22500948/211M', 'ค่าบริการบำรุงรักษาลิฟต์', NULL, NULL, '27000.00'),
(485, 90, '1', NULL, 'พนักงานรักษาความปลอดภัย 1 คน ปฏิบัติหน้าที่เวลา 07.00-19.00 น. ทุกวัน', NULL, NULL, NULL),
(486, 90, '2', NULL, 'พนักงานรักษาความปลอดภัย 1 คน ปฏิบัติหน้าที่เวลา 19.00-07.00 น. ทุกวัน', NULL, NULL, NULL),
(487, 91, '1', 'PW1-000586', 'LEONICS UPS NUBOS-1000 (1000VA/500W) (2Y) (VAT 7%)', 1, '1950.00', '1950.00'),
(488, 92, '1', '4007198', 'ผงหมึก ดำ HP 107A (W1107A)', 0, '1757.01', '3514.02'),
(489, 93, '1', '8851932450263', 'ซันซิล แชมพูสีเขียว 475 มล 1+1', 0, '195.00', '195.00'),
(490, 94, NULL, NULL, 'TMN WALLET', 2, '4276.63', '8593.25'),
(491, 95, NULL, '1008984', 'น้ำสิงห์เพ็ท ใหม่ (กลม) (12x750CC)', 888, '17.75', '2710.50'),
(492, 96, '1', NULL, 'POP-UP 200แผ่น/120ห่อ กระดาษเช็ดปาก (24000ผ.)', 0, '865.00', '2595.00'),
(493, 97, '1', 'V7 8858764810548', 'สเปรย์ไล่หนู GREENHOUSE 300ML', 0, '110.00', '110.00'),
(494, 97, '2', 'V7 8850273191118', 'สเปรย์ไล่จิ้งจก ARS 300มล.', 0, '129.00', '129.00'),
(495, 97, '3', 'V7 8887549694745', 'ถ่านธรรมดา AAA R03NT PACK4 BK PAN', 0, '67.00', '67.00'),
(496, 98, '1', '834279', 'เซพแพ็ค สามชั้นหมู (XL) 6 กก.', 0, '199.00', '2370.49'),
(497, 98, '2', '825262', 'วังขนาย น้ำตาลทรายขาว 1 กก. x 25', 0, '650.00', '3250.00'),
(498, 98, '3', '164621', 'เซพแพ็ค แป้งทอดกรอบ 1 กก.', 0, '36.00', '720.00'),
(499, 98, '4', '800659', 'นกเหยี่ยว นมข้นจืด 1 ล. x 12', 0, '609.00', '2436.00'),
(500, 98, '5', '837643', 'เอโร่ แป้งข้าวโพด 1 กก.', 0, '37.00', '1850.00'),
(501, 99, '1', '1008984', 'น้ำสิงห์เพ็ท ใหม่ (กลม) (12x750CC)', 0, '71.96', '2710.50'),
(502, 100, '1', '8850999141015', 'เบียร์ลีโอใหญ่ 620 มล. X12 ขวด', 0, '639.00', '639.00'),
(503, 100, '1', '8850999111018', 'เบียร์สิงห์ 620 มลX12ขวด', 0, '688.00', '688.00'),
(504, 101, '1', '2111080146255', 'พริกขี้หนูเขียวเด็ดถุงใหญ่ กก.ละ', 0, '73.00', '146.25'),
(505, 101, '2', '2111590050752', 'เผือก กก.ละ', 0, '59.00', '50.75'),
(506, 101, '3', '23804463', 'เห็ดนางรมหลวงมินิ 500กรัม แพ็คละ', 0, '49.00', '98.00'),
(507, 101, '4', '2110700073506', 'มะเขือเทศญี่ปุ่น กก.ละ', 0, '69.00', '73.50'),
(508, 101, '5', '28526209', 'ขนมบังลอด ไส้คละรส 50x6 ชิ้น', 0, '52.00', '52.00'),
(509, 101, '6', '8855051118299', 'ถุงกล่อง 3 ช่อง+ฝา PP 1X25', 0, '105.00', '210.00'),
(510, 101, '7', '29105441', 'มะเขือเทศราชินี 500กรัม แพ็คละ', 0, '45.00', '45.00'),
(511, 101, '8', '2165710073756', 'แครอทนอก จีน กก.ละ', 0, '18.00', '73.75'),
(512, 102, '1', '204594', 'โปรไฮคลีนผงอเนกประสงค์ 20กก.', 3, '560.00', '1680.00'),
(513, 102, '2', '734111', 'ปรุงทิพย์เกลือ 5000ก. (6ชิ้น)', 2, '268.00', '536.00'),
(514, 103, '1', '69989391', 'วอลล์ไอศกรีมตักมัทฉะ P1X6.5L', 1, '319.00', '319.00'),
(515, 103, '2', '69989389', 'วอลล์ไอศกรีมตักรวมมิตร P1X6.5L', 2, '319.00', '638.00'),
(516, 104, '1', NULL, 'เบียร์ช้างคลาสสิค 620 มล.', 0, '579.44', '2897.20'),
(517, 105, '1', 'LMTH1055', 'LINEMAN - DELIVERY GP FEE', NULL, NULL, '22036.29'),
(518, 106, '1', '1008984', 'น้ำสิงห์เพ็ท ใหม่ (กลม) (12x750CC)', 0, '71.96', '2710.50'),
(519, 107, '1', '834279', 'เซพแพ็ค สามชั้นหมู (XL) 6 กก.', 0, '189.00', '1993.57'),
(520, 108, NULL, '1008984', 'น้ำสิงห์เพ็ท ใหม่ (กลม) (12x750CC)', 50, '887.50', '2710.50'),
(521, 109, '1', 'TH-2000-92', 'ไทยฮันนี่ 1KG. ลำไย/ขวดไวน์', 0, '1500.00', '7500.00'),
(522, 110, '1', '147447', 'ซุปเปอร์ไฟน์ แป้งข้าวโพด 1 กก.', 0, '30.00', '1500.00'),
(523, 111, '37', NULL, NULL, 1, '4729.25', '4729.25'),
(524, 111, '37', NULL, NULL, 2, '3227.10', '6454.20'),
(525, 112, NULL, '03-TR100004-1', 'บัตรตอกบันทึกเวลา MAX', 0, '3.27', '327.10'),
(526, 113, '210815', '210815', 'เส้นหมี่อบใหญ่ 2.7กก. (ห่อ)', 0, '158.00', '1995.54'),
(527, 114, '1', NULL, NULL, 0, '4089.25', '4089.25'),
(528, 114, '2', NULL, NULL, 7, '4892.52', '4892.52'),
(529, 115, '1', '04-01-01-01F', 'OMEGA DISH C น้ำยาล้างจาน', 0, '1000.00', '1000.00'),
(530, 115, '2', '04-01-01-03', 'OMEGA DISH R น้ำยาช่วยแห้ง', 0, '2000.00', '2000.00'),
(531, 116, '1', 'SL - 01', 'เบียร์สิงห์ใหญ่', 0, '688.00', '6880.00'),
(532, 116, '2', 'LEO- 01', 'เบียร์ลีโอใหญ่', 0, '644.00', '3220.00'),
(533, 116, '3', 'SODA-01', 'โซดาสิงห์', 0, '140.00', '2100.00'),
(534, 117, '7', '8855051110299', 'เอวีรกล่อง3ช่อง+ฝา PP 1X25', 0, '89.00', '623.00'),
(535, 117, '5', '8859538890537', 'เอวีร่ากล่องชานอ้อย(S) 1000มล 1X50', 0, '189.00', '945.00'),
(536, 117, NULL, '2161500034259', 'มันเทศไทยสีม่วง', 0, '39.00', '34.25'),
(537, 117, NULL, '29105441', 'มะเขือเทศราชินี 500กรัม แพ็คละ', 0, '45.00', '45.00'),
(538, 117, NULL, '2165710089252', 'แครอทนอก จีน กก.ละ', 0, '22.00', '89.25'),
(539, 117, NULL, '8850423001090', 'เฮลส์บลูบอยน้ำหวานรสสละ710มลX12', 0, '790.00', '790.00'),
(540, 118, '1', '69592301', 'วอลล์ไอศกรีมตักสตรอ V 6.5L P1', 1, '319.00', '319.00'),
(541, 118, '2', '69989389', 'วอลล์ไอศกรีมตักรวมมิตร P1X6.5L', 2, '319.00', '638.00'),
(542, 118, '3', '69592300', 'วอลล์ไอศกรีมตักช็อกโกแลต V 6.3', 1, '319.00', '319.00'),
(543, 118, '4', '68793779', 'วอลล์ไอศกรีมตักช็อกโกแลตชิป H', 1, '319.00', '319.00'),
(544, 119, NULL, NULL, 'ชำระโดย TMN WALLET', 1, '5998.25', '5998.25'),
(545, 120, NULL, '2104070166258', 'แคนตาลูปพันธุ์ขันเลดี้ 10กก. กก.ละ', 1, '35.00', '166.25'),
(546, 120, NULL, '2104070203250', 'แคนตาลูปพันธุ์ขันเลดี้ 10กก. กก.ละ', 1, '35.00', '203.25'),
(547, 121, '1', '3618053', 'ไก่งวง ซอสเปรี้ยวสีขาว (สูตร 1)', 6, '73.00', '438.00'),
(548, 121, '2', '3705012', 'HALES BLUE BOY กลิ่นสละ', 1, '67.00', '67.00'),
(549, 121, '3', '3705012', 'HALES BLUE BOY กลิ่นสละ', 1, '67.00', '67.00'),
(550, 121, '4', '3307028', 'มังกรคู่ ก๋วยเตี๋ยวเซี่ยงไฮ้แผ่นตัด', 1, '42.50', '42.50'),
(551, 121, '5', '3103083', 'ตราต้นสน แป้งสลิ่ม', 5, '72.50', '362.50'),
(552, 121, '6', '3305043', 'SAN REMO ELBOWS MACARONI #35', 6, '65.00', '390.00'),
(553, 121, '7', '3305043', 'SAN REMO ELBOWS MACARONI #35', 6, '65.00', '0.00'),
(554, 121, '8', '3307114', 'SUN LEE เส้นขนมจีนอบแห้ง', 4, '76.00', '304.00'),
(555, 121, '9', '3307114', 'SUN LEE เส้นขนมจีนอบแห้ง', 2, '76.00', '0.00'),
(556, 122, NULL, 'LCNMAU1AJAD1213', 'หัวกะทิ 100% อร่อยดี 1000 ML', 0, '864.49', '8644.90'),
(557, 123, '40', NULL, NULL, 1, '1841.50', '1841.50'),
(558, 123, '40', NULL, NULL, 2, '1991.12', '3982.24'),
(559, 124, '1', '834279', 'เซพแพ็ค สามชั้นหมู (XL) 6 กก.', 0, '176.00', '2231.68'),
(560, 124, '2', '831294', 'เอโร่ กล่องอาหาร พร้อมฝา 750 มล. x 25', 0, '65.00', '2600.00'),
(561, 125, '1', '6975188284747', 'AW-DUN1700MT(SG) WASHING TL 16KG TOSHIBA', 1, '8990.00', '8990.00'),
(562, 125, '2', '205000244821', 'C20 DELIVER TO CUSTOMER_KB', 1, '0.00', '0.00'),
(563, 126, NULL, '2194220067252', 'ลดราคากระดูกซุปหมู', 0, '26.00', '67.25'),
(564, 126, NULL, '2194220071259', 'ลดราคากระดูกซุปหมู', 0, '26.00', '71.25'),
(565, 126, NULL, '2194220072003', 'ลดราคากระดูกซุปหมู', 0, '26.00', '72.00'),
(566, 126, NULL, '2194220073000', 'ลดราคากระดูกซุปหมู', 0, '26.00', '73.00'),
(567, 126, NULL, '2194220073000', 'ลดราคากระดูกซุปหมู', 0, '26.00', '73.00'),
(568, 127, NULL, NULL, 'ชาระโดย TMN WALLET', NULL, NULL, '3261.75'),
(569, 128, NULL, NULL, 'ค่าน้ำและค่าบริการ', 248, '14.76', '3660.48'),
(570, 129, '1', NULL, NULL, NULL, NULL, '1622.75'),
(571, 129, '2', NULL, NULL, NULL, NULL, '5241.12'),
(572, 130, '1', '2118500079000', 'สลัดแก้วนอก กก.ละ', 0, '59.00', '79.00'),
(573, 131, '1', '5000267024233', 'JW BLACK LABEL 70CL*1', 0, '1397.00', '1397.00'),
(574, 131, '4', '8858820900022', 'รีเจนซี่แบน35 ชล. * 1 แบน', 0, '345.00', '1380.00'),
(575, 132, NULL, NULL, NULL, 1, '3495.75', '3495.75'),
(576, 132, NULL, NULL, NULL, 2, '2445.79', '4891.58'),
(577, 133, '1', '834279', 'เซพแพ็ค สามชั้นหมู (XL) 6 กก.', 0, '181.00', '2158.43'),
(578, 133, '2', '104884', 'โบนัส น้ำมันปาล์ม ถุงเติม 1 ล. 12 ถุง', 0, '605.00', '3630.00'),
(579, 133, '3', '825262', 'วังขนาย น้ำตาลทรายขาว 1 กก. x 25', 0, '650.00', '2600.00'),
(580, 134, '1', '1002011', 'โคคาโคลา ขวด 10 ออนซ์ 1x24', 0, '213.08', '1065.40'),
(581, 134, '2', '3150101', '0100116434 LH CC 280ml 14.-\nน้ำดื่มน้ำทิพย์ ขวด 550 มล. 1x12', 0, '56.07', '616.77'),
(582, 135, '1', '5000267024233', 'JW BLACK LABEL 70CL*1', 0, '1280.00', '1280.00'),
(583, 135, '2', '8850999111018', 'เบียรสิงห์ 620 มลX12ขวด', 0, '688.00', '1376.00'),
(584, 136, NULL, '1008984', 'น้ำสิงห์เส็ท ใหม่ (กลม) (12x750CC)', 50, '887.50', '2710.50'),
(585, 137, '1', NULL, 'เบียร์ช้างคลาสสิค 620 มล.', 0, '579.44', '2897.20'),
(586, 138, NULL, NULL, NULL, 1, '0.00', '3562.50'),
(587, 138, '48', NULL, NULL, 2, '7.00', '5755.14'),
(588, 139, '1', NULL, 'ชาระโดย TMN WALLET', NULL, NULL, '6278.25'),
(589, 140, '1', NULL, 'น้ำมันพริกเผา ตราหัวฮะเส็ง (720ml x 12)', 2, '930.00', '1860.00'),
(590, 140, '2', NULL, 'น้ำพริกเผา ตราหัวฮะเส็ง (2700gx6)', 2, '1678.00', '3356.00'),
(591, 140, '3', NULL, 'น้ำจิ้มไก่ ตราหัวฮะเส็ง (1000gx12)', 2, '406.00', '812.00'),
(592, 141, NULL, NULL, 'ค่าไฟฟ้า', 6170, '28103.88', '30071.15'),
(593, 142, NULL, '107244', 'ซีอิ๊วขาว 1L', 1, '357.01', '714.02'),
(594, 142, NULL, '196286', 'ซอสปรุงรสอาหาร 700ML แพ็ค', 3, '402.80', '4028.00'),
(595, 143, NULL, NULL, 'รายการสินค้า', NULL, NULL, '6618.50'),
(596, 144, '1', '8851932450263', 'ซันซิล แชมพูสีเขียว 475 มล 1+1', 0, '195.00', '195.00'),
(597, 145, '1', '69989391', 'วอลล์ไอศกรีมตักมัทฉะ PIX6.5L', 1, '319.00', '319.00'),
(598, 145, '2', '69989389', 'วอลล์ไอศกรีมตักรวมมิตร PIX6.5L', 2, '319.00', '638.00'),
(599, 146, '1', '204594', 'โปรไฮคลีนผงอเนกประสงค์ 20กก.', 3, '560.00', '1680.00'),
(600, 146, '2', '734111', 'ปรุงทิพย์เกลือ5000ก.(6ชิ้น)', 2, '268.00', '536.00'),
(601, 147, '1', '2111080146255', 'พริกขี้หนูเขียวเด็ดถุงใหญ่ กก.ละ', 0, '73.00', '146.25'),
(602, 147, '2', '2111590050752', 'เผือก กก.ละ', 0, '59.00', '50.75'),
(603, 147, '3', '23804463', 'เห็ดนางรมหลวงมินิ 500กรัม-แพ็คละ', 0, '49.00', '98.00'),
(604, 147, '4', '2110700073506', 'แตงกวาญี่ปุ่น กก.ละ', 0, '69.00', '73.50'),
(605, 147, '5', '28526209', 'ขนมปังโฮลวีท ไส้คละรส 500x6 ชิ้น', 0, '52.00', '52.00'),
(606, 147, '6', '8855051110299', 'ถุงพลาสติก 3 ช่อง+ฝา PP 1X25', 0, '105.00', '210.00'),
(607, 147, '7', '29105441', 'มะเขือเทศราชินี 500กรัม แพ็คละ', 0, '45.00', '45.00'),
(608, 147, '8', '2165710073756', 'แครอทนอก จีน กก.ละ', 0, '18.00', '73.75'),
(609, 148, '1', '8850999141015', 'เบียร์ลีโอใหญ่ 620 มล. X12 ขวด', 0, '639.00', '639.00'),
(610, 148, '1', '8850999111018', 'เบียร์สิงห์ 620 มลX12ขวด', 0, '688.00', '688.00'),
(611, 149, '1', '1008984', 'น้ำสิงห์เพ็ท ใหม่ (กลม) (12x750CC)', 0, '71.96', '887.50'),
(612, 150, '1', '834279', 'เซพแพ็ค สามชั้นหมู (XL) 6 กก.', 0, '199.00', '2370.49'),
(613, 150, '2', '825262', 'วังขนาย น้ำตาลทรายขาว 1 กก. x 25', 0, '650.00', '3250.00'),
(614, 150, '3', '164621', 'เซพแพ็ค แป้งทอดกรอบ 1 กก.', 0, '36.00', '720.00'),
(615, 150, '4', '800659', 'นกเหยี่ยว นมข้นจืด 1 ล. x 12', 0, '609.00', '2436.00'),
(616, 150, '5', '837643', 'เอโร่ แป้งข้าวโพด 1 กก.', 0, '37.00', '1850.00'),
(617, 151, '1', 'V7 8858764810548', 'สเปรย์ไล่หนู GREENHOUSE 300ML', 0, '110.00', '110.00'),
(618, 151, '2', 'V7 8850273191118', 'สเปรย์ไล่จิ้งจก ARS 300มล.', 0, '129.00', '129.00'),
(619, 151, '3', 'V7 8887549694745', 'ถ่านธรรมดา AAA R03NT PACK4 BK PAN', 0, '67.00', '67.00'),
(620, 152, '1', NULL, 'POP-UP 200แผ่น/120ห่อ กระดาษเช็ดปาก (24000ผ.', 0, '865.00', '2595.00'),
(621, 153, '1008984', NULL, 'น้ำสิงห์เพ็ท ใหม่ (กลม) (12x750CC)', 888, '71.96', '2710.50'),
(622, 154, NULL, NULL, 'ชำระโดย TMN WALLET', NULL, NULL, '8593.25'),
(623, 155, '1', NULL, 'เบียร์ช้างคลาสสิค 620 มล.', 5, '579.44', '2897.20'),
(624, 156, NULL, 'AMEX', NULL, NULL, '0.00', '0.00'),
(625, 156, NULL, 'JCB', NULL, NULL, '0.00', '0.00'),
(626, 156, NULL, 'JCB-AFF', NULL, NULL, '0.00', '0.00'),
(627, 156, NULL, 'JCB-AFF-P', NULL, NULL, '0.00', '0.00'),
(628, 156, NULL, 'JCB-P', NULL, NULL, '0.00', '0.00'),
(629, 156, NULL, 'LCS-MCA', NULL, NULL, '0.00', '0.00'),
(630, 156, NULL, 'LCS-VSA', NULL, NULL, '0.00', '0.00'),
(631, 156, NULL, 'LCS-VSA-P', NULL, NULL, '0.00', '0.00'),
(632, 156, NULL, 'MCA', NULL, NULL, '0.00', '0.00'),
(633, 156, NULL, 'MCA-AFF', NULL, NULL, '0.00', '0.00'),
(634, 156, NULL, 'MCA-AFF-P', NULL, NULL, '0.00', '0.00'),
(635, 156, NULL, 'MCA-DCC', NULL, NULL, '0.00', '0.00'),
(636, 156, NULL, 'MCA-DCC-P', NULL, NULL, '0.00', '0.00'),
(637, 156, NULL, 'MCA-INT', NULL, NULL, '0.00', '0.00'),
(638, 156, NULL, 'MCA-INT-P', NULL, NULL, '775.00', '750.12'),
(639, 156, NULL, 'MCA-P', NULL, NULL, '1509.00', '1472.67'),
(640, 156, NULL, 'MCA-SCB-P', NULL, NULL, '0.00', '0.00'),
(641, 156, NULL, 'MCE', NULL, NULL, '0.00', '0.00'),
(642, 156, NULL, 'QR-JCB', NULL, NULL, '0.00', '0.00'),
(643, 156, NULL, 'QR-MCA', NULL, NULL, '0.00', '0.00'),
(644, 156, NULL, 'QR-UPI', NULL, NULL, '0.00', '0.00'),
(645, 156, NULL, 'QR-VSA', NULL, NULL, '0.00', '0.00'),
(646, 156, NULL, 'THSTD-P', NULL, NULL, '0.00', '0.00'),
(647, 156, NULL, 'TPN', NULL, NULL, '0.00', '0.00'),
(648, 156, NULL, 'UP', NULL, NULL, '0.00', '0.00'),
(649, 156, NULL, 'VSA', NULL, NULL, '0.00', '0.00'),
(650, 156, NULL, 'VSA-AFF', NULL, NULL, '0.00', '0.00'),
(651, 156, NULL, 'VSA-AFF-P', NULL, NULL, '0.00', '0.00'),
(652, 156, NULL, 'VSA-DCC', NULL, NULL, '0.00', '0.00'),
(653, 156, NULL, 'VSA-DCC-P', NULL, NULL, '0.00', '0.00'),
(654, 156, NULL, 'VSA-INT', NULL, NULL, '0.00', '0.00'),
(655, 156, NULL, 'VSA-INT-P', NULL, NULL, '0.00', '0.00'),
(656, 156, NULL, 'VSA-P', NULL, NULL, '11132.00', '10864.00'),
(657, 156, NULL, 'VSA-SCB-P', NULL, NULL, '1016.00', '991.54'),
(658, 156, NULL, 'VSCCCO', NULL, NULL, '0.00', '0.00'),
(659, 156, NULL, 'VSPPCO', NULL, NULL, '0.00', '0.00');

-- --------------------------------------------------------

--
-- Table structure for table `old_tax_data`
--

CREATE TABLE `old_tax_data` (
  `tax_id` varchar(20) NOT NULL,
  `V` varchar(10) DEFAULT NULL,
  `Descliotion` varchar(255) DEFAULT NULL,
  `account_code` varchar(50) DEFAULT NULL,
  `account_name` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------------

--
-- Table structure for table `tasks`
--

CREATE TABLE `tasks` (
  `id` bigint(20) NOT NULL,
  `task_date` date NOT NULL,
  `text` varchar(255) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `note` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `tasks`
--

INSERT INTO `tasks` (`id`, `task_date`, `text`, `created_at`, `updated_at`, `note`) VALUES
(19, '2025-06-13', 'จ่ายภาษีหัก ณ ที่จ่าย', '2025-06-11 04:38:49', '2025-06-12 04:36:51', NULL),
(26, '2025-06-05', 'ส่งเอกสารประจำเดือน', '2025-06-11 07:38:38', '2025-06-11 07:38:38', NULL),
(39, '2025-06-20', 'จ่ายภาษีมูลค่าเพิ่ม', '2025-06-17 02:06:05', '2025-06-17 02:06:05', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `username` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('admin','employee') NOT NULL DEFAULT 'employee',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `email` varchar(255) DEFAULT NULL,
  `email_verified` tinyint(1) DEFAULT 0,
  `email_token` varchar(255) DEFAULT NULL,
  `email_token_expires` datetime DEFAULT NULL,
  `reset_token` varchar(255) DEFAULT NULL,
  `reset_token_expires` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `username`, `password`, `role`, `created_at`, `email`, `email_verified`, `email_token`, `email_token_expires`, `reset_token`, `reset_token_expires`) VALUES
(1, 'employee001', '$2b$10$QssGzX80y.Hx2rV0RvUF3.7CKO84MmMmuZHAfZh8C77.Qa3IE5b3.', 'employee', '2025-05-12 06:17:48', NULL, 0, NULL, NULL, NULL, NULL),
(3, 'testuser', '$2b$10$cC.5E6hGCKWGEdeiwS/xEuDAWgVKsKzR98OpfH7hIvuD99LCVoYRm', 'employee', '2025-05-12 10:33:27', NULL, 0, NULL, NULL, NULL, NULL),
(4, 'admin', '$2b$10$Gmos7TFA7Q98iLNjdqQ0Uu201bC96ymO3qlGbV6E1cpVUoocpRuSq', 'admin', '2025-05-12 10:41:08', NULL, 1, NULL, NULL, NULL, NULL),
(5, 'User', '$2b$10$YjyCsMMmrM02MtMEd7Gh4.zob9TM1ZwYSVBBlbSnJSPRKapZ1jhxK', 'employee', '2025-05-12 10:43:59', NULL, 1, NULL, NULL, NULL, NULL),
(6, 'joey', '$2b$10$IqKKHTaVZbEtwMfx8nONGeD6SIzi7CI3iv/8oU2Rq3nMC0Z4Nm8Lm', 'employee', '2025-05-15 01:52:07', NULL, 0, NULL, NULL, NULL, NULL),
(7, 'fakeadmin', '$2b$10$5lCN4KC78rn28T2acVZbO.hJwFxmC3rSrwJFA/MUfwZD/la2FE0LK', 'admin', '2025-05-16 03:53:49', NULL, 0, NULL, NULL, NULL, NULL),
(8, 'fakeadmin2', '$2b$10$RZgF8Q1m0GFWeeuEI27KF.XRLnswsr8Xv9sMTzov6Uuc0qP061PNG', 'employee', '2025-05-16 03:57:41', NULL, 0, NULL, NULL, NULL, NULL),
(9, 'user2', '$2b$10$wMj1MXggzUYld3G.GmZEGeq9WV3B2GUeybr8E4pCi4rtGDhjuUSOW', 'employee', '2025-05-16 04:00:18', NULL, 1, NULL, NULL, NULL, NULL),
(25, 'Kannika', '$2b$10$kyVMJYG3pKshjmKdeITNEOMYlvmDYGz943ufCB9cWhGMLkWfbTUCq', 'employee', '2025-05-19 04:28:40', 'oaoffice.gunkmitl@gmail.com', 1, NULL, NULL, '0cf9378fe4b69dbb7ea1a881e910f10ddcac4898009e28c11da64d507e119a18', '2025-05-21 12:12:45'),
(26, '01100000000', '$2b$10$i6JK8nlFbhQ4XnkwzSuceeiHpvv1F5/i2zuBOPdLOkHePegHVt5YW', 'employee', '2025-05-19 10:23:38', 'oaoffice.kong.ku.csc.@gmail.com', 1, '7eed4956bd995fe922ba8ca19eefe7f4b84fd10078a5899c3c14e1be6019079c', '2025-05-19 18:23:37', NULL, NULL),
(28, 'fight', '$2b$10$gvr75cSwc9WS6JZI9O1HU.5bCwzeofh9uZMsxN8HZL9wxDK2ogN3u', 'employee', '2025-05-20 07:39:59', 'oaoffice.fightrmutp@gmail.com', 1, NULL, NULL, NULL, NULL),
(29, 'fepo', '$2b$10$tuOLoo3g.PhziCz1ieZ6O.74nMJeNjAnv22ZEY2TO50tn2ghZSTLm', 'employee', '2025-05-21 10:25:26', 'fighter231456@gmail.com', 1, NULL, NULL, NULL, NULL);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `auth_logs`
--
ALTER TABLE `auth_logs`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `companies`
--
ALTER TABLE `companies`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `company_tasks`
--
ALTER TABLE `company_tasks`
  ADD PRIMARY KEY (`id`),
  ADD KEY `company_id` (`company_id`),
  ADD KEY `task_id` (`task_id`);

--
-- Indexes for table `daily_notes`
--
ALTER TABLE `daily_notes`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `note_date` (`note_date`);

--
-- Indexes for table `financialsubmission2023`
--
ALTER TABLE `financialsubmission2023`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `financialsubmission2024`
--
ALTER TABLE `financialsubmission2024`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `line_messages`
--
ALTER TABLE `line_messages`
  ADD PRIMARY KEY (`id`),
  ADD KEY `user_id` (`user_id`);

--
-- Indexes for table `line_users`
--
ALTER TABLE `line_users`
  ADD PRIMARY KEY (`user_id`),
  ADD KEY `company_id` (`company_id`);

--
-- Indexes for table `monthly_tax_checklists`
--
ALTER TABLE `monthly_tax_checklists`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_header_item` (`header_id`,`item_type`);

--
-- Indexes for table `monthly_tax_headers`
--
ALTER TABLE `monthly_tax_headers`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_company_month` (`company_id`,`year`,`month`),
  ADD UNIQUE KEY `uq_company_year_month` (`company_id`,`year`,`month`);

--
-- Indexes for table `ocrtaxcert`
--
ALTER TABLE `ocrtaxcert`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `ocrtaxcert_payments`
--
ALTER TABLE `ocrtaxcert_payments`
  ADD PRIMARY KEY (`id`),
  ADD KEY `tax_cert_id` (`tax_cert_id`);

--
-- Indexes for table `ocr_credit_docs`
--
ALTER TABLE `ocr_credit_docs`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `ocr_credit_payments`
--
ALTER TABLE `ocr_credit_payments`
  ADD PRIMARY KEY (`id`),
  ADD KEY `credit_doc_id` (`credit_doc_id`);

--
-- Indexes for table `ocr_credit_transactions`
--
ALTER TABLE `ocr_credit_transactions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `credit_doc_id` (`credit_doc_id`);

--
-- Indexes for table `ocr_documents`
--
ALTER TABLE `ocr_documents`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `ocr_invoices`
--
ALTER TABLE `ocr_invoices`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `ocr_invoice_items`
--
ALTER TABLE `ocr_invoice_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `invoice_id` (`invoice_id`);

--
-- Indexes for table `old_tax_data`
--
ALTER TABLE `old_tax_data`
  ADD PRIMARY KEY (`tax_id`);

--
-- Indexes for table `tasks`
--
ALTER TABLE `tasks`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `username` (`username`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `auth_logs`
--
ALTER TABLE `auth_logs`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=307;

--
-- AUTO_INCREMENT for table `companies`
--
ALTER TABLE `companies`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=87;

--
-- AUTO_INCREMENT for table `company_tasks`
--
ALTER TABLE `company_tasks`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=314;

--
-- AUTO_INCREMENT for table `daily_notes`
--
ALTER TABLE `daily_notes`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

--
-- AUTO_INCREMENT for table `financialsubmission2023`
--
ALTER TABLE `financialsubmission2023`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=346;

--
-- AUTO_INCREMENT for table `financialsubmission2024`
--
ALTER TABLE `financialsubmission2024`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1108;

--
-- AUTO_INCREMENT for table `line_messages`
--
ALTER TABLE `line_messages`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=154;

--
-- AUTO_INCREMENT for table `monthly_tax_checklists`
--
ALTER TABLE `monthly_tax_checklists`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=899;

--
-- AUTO_INCREMENT for table `monthly_tax_headers`
--
ALTER TABLE `monthly_tax_headers`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=38;

--
-- AUTO_INCREMENT for table `ocrtaxcert`
--
ALTER TABLE `ocrtaxcert`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=51;

--
-- AUTO_INCREMENT for table `ocrtaxcert_payments`
--
ALTER TABLE `ocrtaxcert_payments`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=76;

--
-- AUTO_INCREMENT for table `ocr_credit_docs`
--
ALTER TABLE `ocr_credit_docs`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=30;

--
-- AUTO_INCREMENT for table `ocr_credit_payments`
--
ALTER TABLE `ocr_credit_payments`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `ocr_credit_transactions`
--
ALTER TABLE `ocr_credit_transactions`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=726;

--
-- AUTO_INCREMENT for table `ocr_documents`
--
ALTER TABLE `ocr_documents`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=31;

--
-- AUTO_INCREMENT for table `ocr_invoices`
--
ALTER TABLE `ocr_invoices`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=157;

--
-- AUTO_INCREMENT for table `ocr_invoice_items`
--
ALTER TABLE `ocr_invoice_items`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=660;

--
-- AUTO_INCREMENT for table `tasks`
--
ALTER TABLE `tasks`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=40;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=30;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `company_tasks`
--
ALTER TABLE `company_tasks`
  ADD CONSTRAINT `company_tasks_ibfk_1` FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `company_tasks_ibfk_2` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `line_messages`
--
ALTER TABLE `line_messages`
  ADD CONSTRAINT `line_messages_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `line_users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `line_users`
--
ALTER TABLE `line_users`
  ADD CONSTRAINT `line_users_ibfk_1` FOREIGN KEY (`company_id`) REFERENCES `financialsubmission2024` (`id`);

--
-- Constraints for table `monthly_tax_checklists`
--
ALTER TABLE `monthly_tax_checklists`
  ADD CONSTRAINT `fk_header` FOREIGN KEY (`header_id`) REFERENCES `monthly_tax_headers` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `ocrtaxcert_payments`
--
ALTER TABLE `ocrtaxcert_payments`
  ADD CONSTRAINT `ocrtaxcert_payments_ibfk_1` FOREIGN KEY (`tax_cert_id`) REFERENCES `ocrtaxcert` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `ocr_credit_payments`
--
ALTER TABLE `ocr_credit_payments`
  ADD CONSTRAINT `ocr_credit_payments_ibfk_1` FOREIGN KEY (`credit_doc_id`) REFERENCES `ocr_credit_docs` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `ocr_credit_transactions`
--
ALTER TABLE `ocr_credit_transactions`
  ADD CONSTRAINT `ocr_credit_transactions_ibfk_1` FOREIGN KEY (`credit_doc_id`) REFERENCES `ocr_credit_docs` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `ocr_invoice_items`
--
ALTER TABLE `ocr_invoice_items`
  ADD CONSTRAINT `ocr_invoice_items_ibfk_1` FOREIGN KEY (`invoice_id`) REFERENCES `ocr_invoices` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
