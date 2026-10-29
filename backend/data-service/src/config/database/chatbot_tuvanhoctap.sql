-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Máy chủ: 127.0.0.1:3307
-- Thời gian đã tạo: Th4 21, 2026 lúc 05:40 PM
-- Phiên bản máy phục vụ: 10.4.32-MariaDB
-- Phiên bản PHP: 8.0.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Cơ sở dữ liệu: `tuvanhoctap`
--

DELIMITER $$
--
-- Thủ tục
--
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_auto_tao_du_lieu_day_du` (IN `p_hoc_ky_toi_da` INT)   BEGIN
    DECLARE v_ma_sv     VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    DECLARE v_ma_ctdt   VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    DECLARE v_loai_sv   VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    DECLARE v_nhom_gpa  VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    DECLARE v_hoc_ky    INT;
    DECLARE done_sv INT DEFAULT FALSE;

    DECLARE cur_sv CURSOR FOR
        SELECT ma_sv, ma_ctdt, loai_sv, nhom_gpa
        FROM sv_loai;

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done_sv = TRUE;

    -- BƯỚC 1: Đảm bảo có lớp học phần theo tiến trình
    CALL sp_auto_tao_lop_hp_theo_tien_trinh();

    -- BƯỚC 2: Xóa dữ liệu cũ của SV đang học
    DELETE FROM ket_qua_hoc_tap
    WHERE ma_sv IN (SELECT ma_sv FROM sinh_vien WHERE trang_thai = 'Đang học');

    DELETE FROM dang_ky_lop_hp
    WHERE ma_sv IN (SELECT ma_sv FROM sinh_vien WHERE trang_thai = 'Đang học');

    DELETE FROM gpa_sinh_vien
    WHERE ma_sv IN (SELECT ma_sv FROM sinh_vien WHERE trang_thai = 'Đang học');

    -- BƯỚC 3: Phân loại SV (tạm thời 20 tốt + còn lại yếu)
    CREATE TEMPORARY TABLE sv_loai (
        ma_sv     VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
        ma_ctdt   VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
        loai_sv   VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
        nhom_gpa  VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    );

    -- 20 SV học tốt (random phân bổ 5 nhóm GPA)
    INSERT INTO sv_loai (ma_sv, ma_ctdt, loai_sv, nhom_gpa)
    SELECT
        ma_sv, ma_ctdt, 'Tốt',
        CASE (ROW_NUMBER() OVER (ORDER BY RAND()) % 5)
            WHEN 0 THEN 'Xuất sắc'
            WHEN 1 THEN 'Giỏi'
            WHEN 2 THEN 'Khá'
            WHEN 3 THEN 'Trung bình'
            ELSE 'Kém'
        END
    FROM sinh_vien
    WHERE trang_thai = 'Đang học'
    ORDER BY RAND()
    LIMIT 20;

    -- SV còn lại là loại Yếu
    INSERT INTO sv_loai (ma_sv, ma_ctdt, loai_sv, nhom_gpa)
    SELECT ma_sv, ma_ctdt, 'Yếu', NULL
    FROM sinh_vien
    WHERE trang_thai = 'Đang học'
      AND ma_sv NOT IN (SELECT ma_sv FROM sv_loai);

    -- BƯỚC 4: Duyệt từng SV và tạo dữ liệu
    OPEN cur_sv;
    sv_loop: LOOP
        FETCH cur_sv INTO v_ma_sv, v_ma_ctdt, v_loai_sv, v_nhom_gpa;
        IF done_sv THEN LEAVE sv_loop; END IF;

        SET v_hoc_ky = 1;

        WHILE v_hoc_ky <= p_hoc_ky_toi_da DO
            BEGIN
                DECLARE done_mon        INT DEFAULT FALSE;
                DECLARE v_ma_mon        VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
                DECLARE v_ma_lop_hp     VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
                DECLARE v_diem_tp       DECIMAL(4,2);
                DECLARE v_diem_thi      DECIMAL(4,2);
                DECLARE v_diem_tb       DECIMAL(4,2);
                DECLARE v_diem_chu      VARCHAR(5)  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
                DECLARE v_diem_4        DECIMAL(3,2);
                DECLARE v_trang_thai_kq VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
                DECLARE v_ma_lop_hp_lai VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
                DECLARE v_diem_tp_lai   DECIMAL(4,2);
                DECLARE v_diem_thi_lai  DECIMAL(4,2);
                DECLARE v_diem_tb_lai   DECIMAL(4,2);
                DECLARE v_diem_chu_lai  VARCHAR(5)  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
                DECLARE v_diem_4_lai    DECIMAL(3,2);

                DECLARE cur_mon CURSOR FOR
                    SELECT ma_mon
                    FROM tien_trinh_chuan
                    WHERE ma_ctdt = v_ma_ctdt
                      AND hoc_ky_chuan = v_hoc_ky
                    ORDER BY bat_buoc DESC, thu_tu_uu_tien;

                DECLARE CONTINUE HANDLER FOR NOT FOUND SET done_mon = TRUE;

                OPEN cur_mon;
                mon_loop: LOOP
                    FETCH cur_mon INTO v_ma_mon;
                    IF done_mon THEN LEAVE mon_loop; END IF;

                    -- Bỏ qua nếu môn đã đạt trước đó
                    IF (
                        SELECT COUNT(1)
                        FROM ket_qua_hoc_tap kq
                        JOIN lop_hoc_phan lhp ON kq.ma_lop_hp = lhp.ma_lop_hp
                        WHERE kq.ma_sv = v_ma_sv
                          AND lhp.ma_mon = v_ma_mon
                          AND kq.trang_thai = 'Đạt'
                    ) > 0 THEN
                        ITERATE mon_loop;
                    END IF;

                    -- Kiểm tra tiên quyết
                    IF (
                        SELECT COUNT(1)
                        FROM mon_tien_quyet tq
                        WHERE tq.ma_mon = v_ma_mon
                          AND tq.loai_tien_quyet = 'Trước'
                          AND NOT EXISTS (
                              SELECT 1
                              FROM ket_qua_hoc_tap kq2
                              JOIN lop_hoc_phan lhp2 ON kq2.ma_lop_hp = lhp2.ma_lop_hp
                              WHERE kq2.ma_sv = v_ma_sv
                                AND lhp2.ma_mon = tq.ma_mon_tien_quyet
                                AND kq2.trang_thai = 'Đạt'
                          )
                    ) > 0 THEN
                        ITERATE mon_loop;
                    END IF;

                    -- Chọn lớp học phần phù hợp
                    SET v_ma_lop_hp = (
                        SELECT ma_lop_hp
                        FROM lop_hoc_phan
                        WHERE ma_mon = v_ma_mon
                          AND hoc_ky_thuc_te = v_hoc_ky
                        ORDER BY ma_lop_hp
                        LIMIT 1
                    );

                    IF v_ma_lop_hp IS NULL THEN
                        ITERATE mon_loop;
                    END IF;

                    -- Đăng ký lớp (nếu chưa có)
                    IF (
                        SELECT COUNT(1) FROM dang_ky_lop_hp
                        WHERE ma_sv = v_ma_sv AND ma_lop_hp = v_ma_lop_hp
                    ) = 0 THEN
                        INSERT INTO dang_ky_lop_hp (ma_sv, ma_lop_hp, nam_hoc, hoc_ky, loai_dang_ky, trang_thai)
                        VALUES (v_ma_sv, v_ma_lop_hp, '2024-2025', v_hoc_ky, 'Bình thường', 'Đã duyệt');
                    END IF;

                    -- Kỳ hiện tại là kỳ cuối → chỉ nhập điểm thành phần
                    IF v_hoc_ky = p_hoc_ky_toi_da THEN
                        SET v_diem_tp = CASE v_nhom_gpa
                            WHEN 'Xuất sắc'   THEN ROUND(7.5 + (FLOOR(RAND() * 25)) * 0.1, 1)
                            WHEN 'Giỏi'       THEN ROUND(6.5 + (FLOOR(RAND() * 20)) * 0.1, 1)
                            WHEN 'Khá'        THEN ROUND(5.5 + (FLOOR(RAND() * 15)) * 0.1, 1)
                            WHEN 'Trung bình' THEN ROUND(4.5 + (FLOOR(RAND() * 20)) * 0.1, 1)
                            ELSE ROUND(3.0 + (FLOOR(RAND() * 50)) * 0.1, 1)
                        END;
                        IF v_diem_tp > 10 THEN SET v_diem_tp = 10; END IF;
                        IF v_diem_tp < 0  THEN SET v_diem_tp = 0;  END IF;

                        IF (
                            SELECT COUNT(1) FROM ket_qua_hoc_tap
                            WHERE ma_sv = v_ma_sv AND ma_lop_hp = v_ma_lop_hp AND lan_hoc = 1
                        ) = 0 THEN
                            INSERT INTO ket_qua_hoc_tap (
                                ma_sv, ma_lop_hp, nam_hoc, hoc_ky,
                                diem_thanh_phan, diem_thi, diem_cuoi,
                                diem_chu, diem_so, lan_hoc, trang_thai
                            )
                            VALUES (
                                v_ma_sv, v_ma_lop_hp, '2024-2025', v_hoc_ky,
                                v_diem_tp, NULL, NULL,
                                NULL, NULL, 1, 'Đang học'
                            );
                        END IF;

                        ITERATE mon_loop;
                    END IF;

                    -- Kỳ 1 đến kỳ (p_hoc_ky_toi_da - 1): tạo điểm đầy đủ
                    IF v_loai_sv = 'Tốt' THEN
                        SET v_diem_tp = CASE v_nhom_gpa
                            WHEN 'Xuất sắc' THEN ROUND(7.5 + (FLOOR(RAND() * 25)) * 0.1, 1)
                            WHEN 'Giỏi'     THEN ROUND(6.5 + (FLOOR(RAND() * 20)) * 0.1, 1)
                            WHEN 'Khá'      THEN ROUND(5.5 + (FLOOR(RAND() * 15)) * 0.1, 1)
                            ELSE ROUND(5.0 + (FLOOR(RAND() * 20)) * 0.1, 1)
                        END;
                        SET v_diem_thi = v_diem_tp;
                        IF v_diem_tp  > 10 THEN SET v_diem_tp  = 10; END IF;
                        IF v_diem_thi > 10 THEN SET v_diem_thi = 10; END IF;
                        IF v_diem_tp  < 0  THEN SET v_diem_tp  = 0;  END IF;
                        IF v_diem_thi < 0  THEN SET v_diem_thi = 0;  END IF;
                        SET v_diem_tb       = ROUND(v_diem_tp * 0.3 + v_diem_thi * 0.7, 2);
                        SET v_trang_thai_kq = 'Đạt';
                    ELSE
                        SET v_diem_tp  = ROUND((FLOOR(RAND() * 101)) * 0.1, 1);
                        SET v_diem_thi = ROUND((FLOOR(RAND() * 101)) * 0.1, 1);
                        IF v_diem_tp  > 10 THEN SET v_diem_tp  = 10; END IF;
                        IF v_diem_thi > 10 THEN SET v_diem_thi = 10; END IF;
                        SET v_diem_tb       = ROUND(v_diem_tp * 0.3 + v_diem_thi * 0.7, 2);
                        SET v_trang_thai_kq = CASE WHEN v_diem_tb >= 4.0 THEN 'Đạt' ELSE 'Trượt' END;
                    END IF;

                    -- Quy đổi điểm chữ + điểm 4
                    IF v_diem_tb >= 8.5 THEN
                        SET v_diem_chu = 'A';  SET v_diem_4 = 4.00;
                    ELSEIF v_diem_tb >= 8.0 THEN
                        SET v_diem_chu = 'B+'; SET v_diem_4 = 3.50;
                    ELSEIF v_diem_tb >= 7.0 THEN
                        SET v_diem_chu = 'B';  SET v_diem_4 = 3.00;
                    ELSEIF v_diem_tb >= 6.5 THEN
                        SET v_diem_chu = 'C+'; SET v_diem_4 = 2.50;
                    ELSEIF v_diem_tb >= 5.5 THEN
                        SET v_diem_chu = 'C';  SET v_diem_4 = 2.00;
                    ELSEIF v_diem_tb >= 5.0 THEN
                        SET v_diem_chu = 'D+'; SET v_diem_4 = 1.50;
                    ELSEIF v_diem_tb >= 4.0 THEN
                        SET v_diem_chu = 'D';  SET v_diem_4 = 1.00;
                    ELSE
                        SET v_diem_chu = 'F';  SET v_diem_4 = 0.00;
                    END IF;

                    -- Insert kết quả lần 1 (nếu chưa có)
                    IF (
                        SELECT COUNT(1) FROM ket_qua_hoc_tap
                        WHERE ma_sv = v_ma_sv AND ma_lop_hp = v_ma_lop_hp AND lan_hoc = 1
                    ) = 0 THEN
                        INSERT INTO ket_qua_hoc_tap (
                            ma_sv, ma_lop_hp, nam_hoc, hoc_ky,
                            diem_thanh_phan, diem_thi, diem_cuoi,
                            diem_chu, diem_so, lan_hoc, trang_thai
                        )
                        VALUES (
                            v_ma_sv, v_ma_lop_hp, '2024-2025', v_hoc_ky,
                            v_diem_tp, v_diem_thi, v_diem_tb,
                            v_diem_chu, v_diem_4, 1, v_trang_thai_kq
                        );
                    END IF;

                    -- SV Yếu: nếu trượt ở kỳ 1-2 → học lại kỳ sau (đạt)
                    IF v_loai_sv = 'Yếu'
                       AND v_trang_thai_kq = 'Trượt'
                       AND v_hoc_ky < p_hoc_ky_toi_da - 1
                    THEN
                        SET v_ma_lop_hp_lai = (
                            SELECT ma_lop_hp
                            FROM lop_hoc_phan
                            WHERE ma_mon = v_ma_mon AND hoc_ky_thuc_te = v_hoc_ky + 1
                            ORDER BY ma_lop_hp
                            LIMIT 1
                        );

                        IF v_ma_lop_hp_lai IS NOT NULL THEN
                            -- Đăng ký học lại
                            IF (
                                SELECT COUNT(1) FROM dang_ky_lop_hp
                                WHERE ma_sv = v_ma_sv AND ma_lop_hp = v_ma_lop_hp_lai
                            ) = 0 THEN
                                INSERT INTO dang_ky_lop_hp (ma_sv, ma_lop_hp, nam_hoc, hoc_ky, loai_dang_ky, trang_thai)
                                VALUES (v_ma_sv, v_ma_lop_hp_lai, '2024-2025', v_hoc_ky + 1, 'Học lại', 'Đã duyệt');
                            END IF;

                            -- Điểm học lại: đạt, mức trung bình - khá
                            SET v_diem_tp_lai  = ROUND(4.5 + (FLOOR(RAND() * 35)) * 0.1, 1);
                            SET v_diem_thi_lai = ROUND(5.0 + (FLOOR(RAND() * 40)) * 0.1, 1);
                            IF v_diem_tp_lai  > 10 THEN SET v_diem_tp_lai  = 10; END IF;
                            IF v_diem_thi_lai > 10 THEN SET v_diem_thi_lai = 10; END IF;
                            SET v_diem_tb_lai = ROUND(v_diem_tp_lai * 0.3 + v_diem_thi_lai * 0.7, 2);
                            IF v_diem_tb_lai < 4.0 THEN SET v_diem_tb_lai = 4.5; END IF;

                            IF v_diem_tb_lai >= 8.5 THEN
                                SET v_diem_chu_lai = 'A';  SET v_diem_4_lai = 4.00;
                            ELSEIF v_diem_tb_lai >= 8.0 THEN
                                SET v_diem_chu_lai = 'B+'; SET v_diem_4_lai = 3.50;
                            ELSEIF v_diem_tb_lai >= 7.0 THEN
                                SET v_diem_chu_lai = 'B';  SET v_diem_4_lai = 3.00;
                            ELSEIF v_diem_tb_lai >= 6.5 THEN
                                SET v_diem_chu_lai = 'C+'; SET v_diem_4_lai = 2.50;
                            ELSEIF v_diem_tb_lai >= 5.5 THEN
                                SET v_diem_chu_lai = 'C';  SET v_diem_4_lai = 2.00;
                            ELSEIF v_diem_tb_lai >= 5.0 THEN
                                SET v_diem_chu_lai = 'D+'; SET v_diem_4_lai = 1.50;
                            ELSE
                                SET v_diem_chu_lai = 'D';  SET v_diem_4_lai = 1.00;
                            END IF;

                            IF (
                                SELECT COUNT(1) FROM ket_qua_hoc_tap
                                WHERE ma_sv = v_ma_sv AND ma_lop_hp = v_ma_lop_hp_lai AND lan_hoc = 2
                            ) = 0 THEN
                                INSERT INTO ket_qua_hoc_tap (
                                    ma_sv, ma_lop_hp, nam_hoc, hoc_ky,
                                    diem_thanh_phan, diem_thi, diem_cuoi,
                                    diem_chu, diem_so, lan_hoc, trang_thai
                                )
                                VALUES (
                                    v_ma_sv, v_ma_lop_hp_lai, '2024-2025', v_hoc_ky + 1,
                                    v_diem_tp_lai, v_diem_thi_lai, v_diem_tb_lai,
                                    v_diem_chu_lai, v_diem_4_lai, 2, 'Đạt'
                                );
                            END IF;
                        END IF;
                    END IF;

                END LOOP mon_loop;
                CLOSE cur_mon;
            END;

            SET v_hoc_ky = v_hoc_ky + 1;
        END WHILE;

    END LOOP sv_loop;

    CLOSE cur_sv;
    DROP TEMPORARY TABLE sv_loai;

    -- (Tùy chọn) Gọi lại procedure tính GPA tổng nếu có
    -- CALL sp_tinh_gpa_tat_ca_sinh_vien();
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_auto_tao_lop_hp_theo_tien_trinh` ()   BEGIN
    DECLARE v_ma_mon     VARCHAR(20)  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    DECLARE v_hoc_ky     INT;
    DECLARE v_ma_lop_hp  VARCHAR(20)  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    DECLARE v_ten_lop_hp VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    DECLARE done INT DEFAULT FALSE;

    DECLARE cur CURSOR FOR
        SELECT DISTINCT ma_mon, hoc_ky_chuan
        FROM tien_trinh_chuan
        WHERE hoc_ky_chuan <= 4
        ORDER BY hoc_ky_chuan;

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = TRUE;

    OPEN cur;
    cur_loop: LOOP
        FETCH cur INTO v_ma_mon, v_hoc_ky;
        IF done THEN LEAVE cur_loop; END IF;

        IF (SELECT COUNT(1) FROM lop_hoc_phan
            WHERE ma_mon = v_ma_mon
              AND nam_hoc = '2024-2025'
              AND hoc_ky_thuc_te = v_hoc_ky) = 0
        THEN
            SET v_ma_lop_hp  = CONCAT('LHP_', LEFT(v_ma_mon, 10), '_', CAST(v_hoc_ky AS CHAR));
            SET v_ten_lop_hp = CONCAT('Lớp HP ', v_ma_mon, ' - HK', CAST(v_hoc_ky AS CHAR));

            INSERT INTO lop_hoc_phan
                (ma_lop_hp, ma_mon, ten_lop_hp, nam_hoc, hoc_ky_thuc_te, hoc_ky_chuan, trang_thai)
            VALUES
                (v_ma_lop_hp, v_ma_mon, v_ten_lop_hp, '2024-2025', v_hoc_ky, v_hoc_ky, 'Mở');
        END IF;

    END LOOP;

    CLOSE cur;

    SELECT 'Đã tạo lớp học phần xong.' AS message;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_goi_y_mon_hoc_ky_tiep` (IN `p_ma_sv` VARCHAR(20), IN `p_so_tin_chi_muon` INT, IN `p_uu_tien_mon_no` TINYINT(1))   BEGIN
    DECLARE v_ma_ctdt      VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    DECLARE v_hk_hien_tai  INT;
    DECLARE v_tc_toi_da    INT;
    DECLARE v_tc_toi_thieu INT;
    DECLARE v_msg          VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

    -- Kiểm tra sinh viên
    SET v_ma_ctdt = (SELECT ma_ctdt FROM sinh_vien WHERE ma_sv = p_ma_sv);
    IF v_ma_ctdt IS NULL THEN
        SET v_msg = CONCAT('Không tìm thấy sinh viên: ', p_ma_sv);
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
    END IF;

    -- Học kỳ chuẩn hiện tại của sinh viên
    SET v_hk_hien_tai = (
        SELECT IFNULL(MAX(ttc.hoc_ky_chuan), 0)
        FROM ket_qua_hoc_tap kq
        JOIN lop_hoc_phan lhp ON kq.ma_lop_hp = lhp.ma_lop_hp
        JOIN tien_trinh_chuan ttc
            ON lhp.ma_mon = ttc.ma_mon
           AND ttc.ma_ctdt = v_ma_ctdt
        WHERE kq.ma_sv = p_ma_sv
          AND kq.trang_thai = 'Đạt'
    );
    SET v_hk_hien_tai = v_hk_hien_tai + 1;

    -- Giới hạn TC theo CTĐT
    SELECT
        tin_chi_toi_da_moi_ky,
        tin_chi_toi_thieu_moi_ky
    INTO v_tc_toi_da, v_tc_toi_thieu
    FROM chuong_trinh_dao_tao WHERE ma_ctdt = v_ma_ctdt;

    IF p_so_tin_chi_muon > v_tc_toi_da    THEN SET p_so_tin_chi_muon = v_tc_toi_da; END IF;
    IF p_so_tin_chi_muon < v_tc_toi_thieu THEN SET p_so_tin_chi_muon = v_tc_toi_thieu; END IF;

    -- Danh sách gợi ý
    SELECT
        mh.ma_mon,
        mh.ten_mon,
        mh.so_tin_chi,
        mh.loai_mon,
        ttc.hoc_ky_chuan,
        ttc.bat_buoc,
        ttc.nhom_tu_chon,

        CASE
            WHEN ttc.hoc_ky_chuan < v_hk_hien_tai       THEN 1
            WHEN ttc.hoc_ky_chuan = v_hk_hien_tai        THEN 2
            WHEN ttc.hoc_ky_chuan = v_hk_hien_tai + 1    THEN 3
            ELSE 4
        END AS muc_uu_tien,

        CASE
            WHEN ttc.hoc_ky_chuan < v_hk_hien_tai
                THEN 'Môn nợ/trễ tiến độ - cần học bù'
            WHEN ttc.hoc_ky_chuan = v_hk_hien_tai
                THEN CONCAT('Môn chuẩn của kỳ ', CAST(v_hk_hien_tai AS CHAR))
            WHEN ttc.hoc_ky_chuan = v_hk_hien_tai + 1
                THEN 'Có thể học trước để giảm tải kỳ sau'
            ELSE 'Môn tương lai - chỉ đăng ký nếu còn TC'
        END AS ly_do_goi_y,

        CASE
            WHEN EXISTS (
                SELECT 1 FROM lop_hoc_phan lhp2
                WHERE lhp2.ma_mon = mh.ma_mon
                  AND lhp2.trang_thai = 'Mở'
            ) THEN 'Có lớp mở'
            ELSE 'Chưa có lớp - liên hệ phòng đào tạo'
        END AS trang_thai_lop,

        (
            SELECT ma_lop_hp
            FROM lop_hoc_phan
            WHERE ma_mon = mh.ma_mon AND trang_thai = 'Mở'
            ORDER BY ma_lop_hp
            LIMIT 1
        ) AS ma_lop_hp_goi_y,

        v_hk_hien_tai        AS hoc_ky_goi_y,
        p_so_tin_chi_muon    AS tong_tc_mong_muon,
        v_tc_toi_da          AS tc_toi_da_cho_phep

    FROM tien_trinh_chuan ttc
    JOIN mon_hoc mh ON ttc.ma_mon = mh.ma_mon
    WHERE ttc.ma_ctdt = v_ma_ctdt
      AND NOT EXISTS (
          SELECT 1 FROM ket_qua_hoc_tap kq
          JOIN lop_hoc_phan lhp ON kq.ma_lop_hp = lhp.ma_lop_hp
          WHERE kq.ma_sv = p_ma_sv
            AND lhp.ma_mon = mh.ma_mon
            AND kq.trang_thai = 'Đạt'
      )
      AND NOT EXISTS (
          SELECT 1 FROM dang_ky_lop_hp dk
          JOIN lop_hoc_phan lhp2 ON dk.ma_lop_hp = lhp2.ma_lop_hp
          WHERE dk.ma_sv = p_ma_sv
            AND lhp2.ma_mon = mh.ma_mon
            AND dk.trang_thai = 'Đã duyệt'
      )
      AND NOT EXISTS (
          SELECT 1 FROM mon_tien_quyet tq
          WHERE tq.ma_mon = mh.ma_mon
            AND tq.loai_tien_quyet = 'Trước'
            AND NOT EXISTS (
                SELECT 1 FROM ket_qua_hoc_tap kq2
                JOIN lop_hoc_phan lhp3 ON kq2.ma_lop_hp = lhp3.ma_lop_hp
                WHERE kq2.ma_sv = p_ma_sv
                  AND lhp3.ma_mon = tq.ma_mon_tien_quyet
                  AND kq2.trang_thai = 'Đạt'
            )
      )
      AND ttc.hoc_ky_chuan <= v_hk_hien_tai + 1

    ORDER BY
        CASE WHEN p_uu_tien_mon_no = 1 THEN
            CASE
                WHEN ttc.hoc_ky_chuan < v_hk_hien_tai  THEN 1
                WHEN ttc.hoc_ky_chuan = v_hk_hien_tai  THEN 2
                ELSE 3
            END
        ELSE ttc.hoc_ky_chuan
        END,
        ttc.bat_buoc DESC,
        mh.so_tin_chi DESC;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_lay_danh_sach_mon_no` (IN `p_ma_sv` VARCHAR(20))   BEGIN
    SELECT * FROM view_mon_no
    WHERE ma_sv = p_ma_sv
    ORDER BY muc_do_uu_tien, hoc_ky_chuan, bat_buoc DESC;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_lay_lich_su_hoc_tap` (IN `p_ma_sv` VARCHAR(20), IN `p_hoc_ky` INT)   BEGIN
    SELECT
        kq.hoc_ky,
        kq.nam_hoc,
        lhp.ma_mon,
        mh.ten_mon,
        mh.so_tin_chi,
        kq.lan_hoc,
        kq.diem_thanh_phan,
        kq.diem_thi,
        kq.diem_cuoi,
        kq.diem_chu,
        kq.diem_so,
        kq.trang_thai,
        lhp.giang_vien
    FROM ket_qua_hoc_tap kq
    JOIN lop_hoc_phan lhp ON kq.ma_lop_hp = lhp.ma_lop_hp
    JOIN mon_hoc mh ON lhp.ma_mon = mh.ma_mon
    WHERE kq.ma_sv = p_ma_sv
      AND (p_hoc_ky IS NULL OR kq.hoc_ky = p_hoc_ky)
    ORDER BY kq.hoc_ky, kq.lan_hoc, mh.ten_mon;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_lay_mon_co_the_dang_ky` (IN `p_ma_sv` VARCHAR(20), IN `p_hoc_ky_thuc_te` INT)   BEGIN
    SELECT *
    FROM view_mon_co_the_dang_ky
    WHERE ma_sv = p_ma_sv
      AND trang_thai_dang_ky = 'CO_THE_DANG_KY'
      AND (p_hoc_ky_thuc_te IS NULL OR hoc_ky_thuc_te = p_hoc_ky_thuc_te)
    ORDER BY hoc_ky_chuan, bat_buoc DESC, so_tin_chi DESC;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_lay_thong_tin_sinh_vien` (IN `p_ma_sv` VARCHAR(20))   BEGIN
    DECLARE v_msg VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    IF (SELECT COUNT(1) FROM sinh_vien WHERE ma_sv = p_ma_sv) = 0 THEN
        SET v_msg = CONCAT('Không tìm thấy sinh viên với mã: ', p_ma_sv);
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
    END IF;
    SELECT * FROM view_bao_cao_tong_hop
    WHERE ma_sv = p_ma_sv;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_lay_tien_do_hoc_tap` (IN `p_ma_sv` VARCHAR(20))   BEGIN
    SELECT * FROM view_tien_do_sinh_vien
    WHERE ma_sv = p_ma_sv
    ORDER BY hoc_ky_chuan, bat_buoc DESC, thu_tu_uu_tien;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_phan_tich_hoc_luc` (IN `p_ma_sv` VARCHAR(20))   BEGIN
    SELECT * FROM view_canh_bao_hoc_vu WHERE ma_sv = p_ma_sv;

    SELECT * FROM view_phan_tich_diem_yeu
    WHERE ma_sv = p_ma_sv
      AND danh_gia_mon != 'Bình thường'
    ORDER BY so_lan_truot DESC, diem_trung_binh ASC;

    SELECT * FROM view_du_doan_tot_nghiep WHERE ma_sv = p_ma_sv;
END$$

CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_tinh_lai_gpa` (IN `p_ma_sv` VARCHAR(20))   BEGIN
    -- Bước 1: Lấy kết quả lần học cuối mỗi môn của mỗi SV (chỉ lần đạt)
    CREATE TEMPORARY TABLE kq_dat_tmp (
        ma_sv       VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
        ma_mon      VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
        hoc_ky      INT,
        diem_so     DECIMAL(3,2),
        so_tin_chi  INT
    );

    INSERT INTO kq_dat_tmp (ma_sv, ma_mon, hoc_ky, diem_so, so_tin_chi)
    SELECT ma_sv, ma_mon, hoc_ky, diem_so, so_tin_chi
    FROM (
        SELECT
            kq.ma_sv,
            lhp.ma_mon,
            kq.hoc_ky,
            kq.diem_so,
            mh.so_tin_chi,
            kq.trang_thai,
            ROW_NUMBER() OVER (
                PARTITION BY kq.ma_sv, lhp.ma_mon
                ORDER BY kq.lan_hoc DESC
            ) AS rn
        FROM ket_qua_hoc_tap kq
        JOIN lop_hoc_phan lhp ON kq.ma_lop_hp = lhp.ma_lop_hp
        JOIN mon_hoc mh ON lhp.ma_mon = mh.ma_mon
        WHERE kq.diem_so IS NOT NULL
          AND (p_ma_sv IS NULL OR kq.ma_sv = p_ma_sv)
    ) t
    WHERE rn = 1 AND trang_thai = 'Đạt';

    -- Bước 2: Tính GPA tích lũy mỗi SV
    CREATE TEMPORARY TABLE gpa_tich_tmp (
        ma_sv           VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
        gpa_tich_luy    DECIMAL(3,2),
        tc_dat_tich_luy INT
    );

    INSERT INTO gpa_tich_tmp (ma_sv, gpa_tich_luy, tc_dat_tich_luy)
    SELECT
        ma_sv,
        CAST(ROUND(SUM(diem_so * so_tin_chi) * 1.0 / NULLIF(SUM(so_tin_chi), 0), 2) AS DECIMAL(3,2)),
        SUM(so_tin_chi)
    FROM kq_dat_tmp
    GROUP BY ma_sv;

    -- Bước 3: Gộp GPA kỳ + tích lũy vào bảng kết quả
    CREATE TEMPORARY TABLE gpa_tinh (
        ma_sv           VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
        hoc_ky          INT,
        gpa_hoc_ky      DECIMAL(3,2),
        gpa_tich_luy    DECIMAL(3,2),
        tc_dat_ky       INT,
        tc_dat_tich_luy INT
    );

    INSERT INTO gpa_tinh (ma_sv, hoc_ky, gpa_hoc_ky, gpa_tich_luy, tc_dat_ky, tc_dat_tich_luy)
    SELECT
        gk.ma_sv,
        gk.hoc_ky,
        gk.gpa_hoc_ky,
        gt.gpa_tich_luy,
        gk.tc_dat_ky,
        gt.tc_dat_tich_luy
    FROM (
        SELECT
            ma_sv,
            hoc_ky,
            CAST(ROUND(SUM(diem_so * so_tin_chi) * 1.0 / NULLIF(SUM(so_tin_chi), 0), 2) AS DECIMAL(3,2)) AS gpa_hoc_ky,
            SUM(so_tin_chi) AS tc_dat_ky
        FROM kq_dat_tmp
        GROUP BY ma_sv, hoc_ky
    ) gk
    JOIN gpa_tich_tmp gt ON gk.ma_sv = gt.ma_sv;

    DROP TEMPORARY TABLE kq_dat_tmp;
    DROP TEMPORARY TABLE gpa_tich_tmp;

    -- Bước 4: Cập nhật vào gpa_sinh_vien (upsert)
    INSERT INTO gpa_sinh_vien (
        ma_sv, nam_hoc, hoc_ky, gpa_hoc_ky, gpa_tich_luy,
        tong_tin_chi_dat, tong_tin_chi_dang_ky, ngay_cap_nhat
    )
    SELECT
        g.ma_sv,
        '2024-2025'       AS nam_hoc,
        g.hoc_ky,
        g.gpa_hoc_ky,
        g.gpa_tich_luy,
        g.tc_dat_tich_luy AS tong_tin_chi_dat,
        (
            SELECT IFNULL(SUM(mh2.so_tin_chi), 0)
            FROM dang_ky_lop_hp dk
            JOIN lop_hoc_phan lhp2 ON dk.ma_lop_hp = lhp2.ma_lop_hp
            JOIN mon_hoc mh2 ON lhp2.ma_mon = mh2.ma_mon
            WHERE dk.ma_sv = g.ma_sv
              AND dk.hoc_ky = g.hoc_ky
              AND dk.trang_thai = 'Đã duyệt'
        )                 AS tong_tin_chi_dang_ky,
        NOW()             AS ngay_cap_nhat
    FROM gpa_tinh g
    ON DUPLICATE KEY UPDATE
        gpa_hoc_ky           = VALUES(gpa_hoc_ky),
        gpa_tich_luy         = VALUES(gpa_tich_luy),
        tong_tin_chi_dat     = VALUES(tong_tin_chi_dat),
        tong_tin_chi_dang_ky = VALUES(tong_tin_chi_dang_ky),
        ngay_cap_nhat        = VALUES(ngay_cap_nhat);

    DROP TEMPORARY TABLE gpa_tinh;

    SELECT 'Đã tính lại GPA thành công.' AS message;
END$$

DELIMITER ;

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `admin_users`
--

CREATE TABLE `admin_users` (
  `id` int(11) NOT NULL,
  `username` varchar(50) DEFAULT NULL,
  `password_hash` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `last_login` datetime DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `admin_users`
--

INSERT INTO `admin_users` (`id`, `username`, `password_hash`, `is_active`, `last_login`, `created_at`) VALUES
(1, 'admin', '$2b$12$.ixVuyRwTiRrOG0UOXLSyuUoPa9.az4I9u2Gl.H7UBZ.9e3vccjmu', 1, '2026-03-16 09:32:22', '2026-03-15 21:11:02');

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `chat_conversations`
--

CREATE TABLE `chat_conversations` (
  `conversation_id` varchar(100) NOT NULL,
  `user_id` varchar(100) NOT NULL,
  `title` varchar(200) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `last_activity` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `chat_conversations`
--

INSERT INTO `chat_conversations` (`conversation_id`, `user_id`, `title`, `created_at`, `last_activity`) VALUES
('0400335d-0281-43a7-b089-463971318e02', 'user_o3uvkomu', 'Điểm cộng khu vực ưu tiên', '2026-03-15 23:50:05', '2026-03-15 23:51:09'),
('04a3962f-0456-4f9a-9052-bb541ee3b093', 'user_bi17mr78', 'bạn có nhớ tôi là ai ko', '2026-03-15 02:01:04', '2026-03-15 02:07:04'),
('0f2632db-29b6-4ac9-bc61-8c0d3f87c44a', 'user_o3uvkomu', 'tôi có điểm như này đã ổn chưa HN232510604003', '2026-03-15 02:55:41', '2026-03-15 02:56:35'),
('51485ecb-a6b4-440a-8cab-30e440ae8c9d', 'user_o3uvkomu', 'Hội thoại mới', '2026-03-16 09:32:44', '2026-03-16 09:32:44'),
('6649fef2-a101-48a5-9281-16d431e990b2', 'user_o3uvkomu', 'cho tôi hỏi về các khu vực tuyển sinh và các mức đ', '2026-03-15 16:58:24', '2026-03-15 23:44:14'),
('67b06cc1-8d94-4986-8c3d-716d2f19d1ae', 'user_bi17mr78', 'Khu vực ưu tiên và điểm cộng', '2026-03-16 09:47:53', '2026-03-16 09:51:11'),
('7f12409e-ee43-4b10-8657-dfcb69a2390e', 'user_bi17mr78', 'Hội thoại tự động', '2026-03-15 01:24:12', '2026-03-15 01:24:37'),
('885949bb-cbc5-49d7-970d-1ac63825560f', 'user_fteis43h', 'bạn tra cho tôi về bạn này SG243510604001', '2026-03-15 02:11:25', '2026-03-15 02:30:11'),
('991a1b59-3285-42c6-9c95-e7bf8ccd4deb', 'user_vz3zhriv', 'Chọn ngành CNTT sau tốt nghiệp', '2026-03-16 09:51:56', '2026-03-16 09:52:47'),
('9ce86ffd-455f-4a87-9986-d0a43b956ca8', 'user_o3uvkomu', 'Các đối tượng tuyển sinh', '2026-03-15 02:56:54', '2026-03-15 16:01:32'),
('a916786d-7956-4c30-a279-f67ae03fda25', 'user_bi17mr78', 'Hội thoại mới', '2026-03-15 01:24:44', '2026-03-15 02:24:52'),
('b9aa9b5c-b647-4ee8-a252-f18a01fb944c', 'user_bi17mr78', 'Các đối tượng tuyển sinh', '2026-03-15 03:08:02', '2026-03-15 15:53:15'),
('c6ad8211-d4c2-4ac8-8228-64a8483ab39c', 'user_o3uvkomu', 'Cách chào hỏi bằng tiếng Anh', '2026-03-16 00:23:25', '2026-03-16 00:23:29'),
('cb7929a3-8aeb-44a5-91b0-06a0eecf3cf0', 'user_bi17mr78', 'Hội thoại mới', '2026-03-15 02:08:38', '2026-03-15 02:10:45'),
('f612d750-6271-4b64-8c0e-75a30a1e78ce', 'user_bi17mr78', 'bạn tra thông tin bạn HN231510604002 này cho tôi v', '2026-03-15 01:29:56', '2026-03-15 02:28:10');

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `chat_messages`
--

CREATE TABLE `chat_messages` (
  `message_id` bigint(20) NOT NULL,
  `conversation_id` varchar(100) DEFAULT NULL,
  `role` varchar(20) DEFAULT NULL,
  `message` longtext DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `chat_messages`
--

INSERT INTO `chat_messages` (`message_id`, `conversation_id`, `role`, `message`, `created_at`) VALUES
(1, '7f12409e-ee43-4b10-8657-dfcb69a2390e', 'user', 'Hạng tốt nghiệp như thế nào?', '2026-03-15 01:24:12'),
(2, '7f12409e-ee43-4b10-8657-dfcb69a2390e', 'assistant', 'Chào bạn,  Mình nói gọn cho bạn dễ hiểu nha ????  Hạng tốt nghiệp được xác định dựa trên **điểm trung bình tích lũy (ĐTBTL)** toàn khóa học, cụ thể như sau:  | Hạng tốt nghiệp | Điểm trung bình tích lũy | | :--- | :--- | | **Xuất sắc** | Từ **3.60** đến **4.00** | | **Giỏi** | Từ **3.20** đến cận **3.59** | | **Khá** | Từ **2.50** đến cận **3.20** | | **Trung bình** | Từ **2.00** đến cận **2.50** |  ⚠️ **Lưu ý quan trọng:** Hạng **Xuất sắc** và **Giỏi** sẽ bị **giảm một mức** nếu rơi vào trường hợp: - Có số tín chỉ các học phần phải **học lại và học cải thiện** vượt quá **5%** so với tổng số tín chỉ quy định cho toàn chương trình đào tạo.  ???? **Tip nhỏ:** Để giữ hạng tốt nghiệp cao, bạn cần tập trung học ngay từ đầu, tránh phải học lại nhiều. Điểm học lại và học cải thiện chỉ được tính vào ĐTBTL nếu cao hơn điểm cũ, nhưng số tín chỉ học lại vượt ngưỡng 5% sẽ ảnh hưởng trực tiếp đến hạng đấy.  (Theo QC số 222 ngày 18/02/2025)  Có gì chưa rõ hỏi mình tiếp nha ????', '2026-03-15 01:24:37'),
(3, 'a916786d-7956-4c30-a279-f67ae03fda25', 'user', 'Các đối tượng tuyển sinh', '2026-03-15 01:24:55'),
(4, 'a916786d-7956-4c30-a279-f67ae03fda25', 'user', 'Các đối tượng tuyển sinh', '2026-03-15 01:25:09'),
(5, 'a916786d-7956-4c30-a279-f67ae03fda25', 'assistant', 'Chào bạn,  Mình nói gọn cho bạn dễ hiểu nha ????  Dựa trên Quy chế, **đối tượng dự tuyển** được xác định tại thời điểm xét tuyển và bao gồm các nhóm sau:  1.  **Anh hùng lao động, Anh hùng lực lượng vũ trang nhân dân, Chiến sĩ thi đua toàn quốc** (đã tốt nghiệp đại học). 2.  **Thí sinh tham gia đội tuyển quốc gia** thi đấu tại các giải quốc tế chính thức (như Olympic, ASIAD, SEA Games, các giải vô địch thế giới/châu Á/Đông Nam Á...), với thời gian đoạt giải không quá 4 năm tính đến thời điểm xét tuyển. 3.  **Các đối tượng chính sách ưu tiên** khác, ví dụ: *   Chỉ huy trưởng, Chỉ huy phó ban chỉ huy quân sự xã, phường, thị trấn. *   Thôn đội trưởng, Trung đội trưởng Dân quân tự vệ nòng cốt đã hoàn thành nghĩa vụ từ 12 tháng trở lên (dự thi ngành Quân sự cơ sở).  ⚠️ **Lưu ý quan trọng:** Tất cả các đối tượng trên đều phải đáp ứng **các điều kiện dự tuyển** như: đạt ngưỡng đầu vào, có đủ sức khỏe và hồ sơ theo quy định.  ???? **Tip nhỏ:** Để biết chi tiết và đầy đủ nhất về đối tượng, điều kiện cho từng ngành và phương thức tuyển sinh cụ thể, bạn nên tra cứu **Đề án tuyển sinh** chính thức của Trường vì đây là tài liệu quy định cụ thể.  (Theo QC số 222 ngày 18/02/2025)  Có gì chưa rõ hỏi mình tiếp nha ????', '2026-03-15 01:25:39'),
(6, 'a916786d-7956-4c30-a279-f67ae03fda25', 'user', 'bạn gợi ý cho tôi môn học tiếp theo của bạn này HN231510604001', '2026-03-15 01:28:54'),
(7, 'a916786d-7956-4c30-a279-f67ae03fda25', 'assistant', 'Chào **Lương Hải Dương** (HN231510604001),  Mình xem qua lộ trình học của bạn và gợi ý các môn nên ưu tiên đăng ký cho kỳ tới như sau nhé ????  ### ???? **Tình hình hiện tại của bạn:** *   **Học kỳ hiện tại:** HK4 (2024-2025) *   **GPA tích lũy:** **1.86** (Xếp loại: Yếu - Cảnh báo mức 3) *   **Tín chỉ đã đạt:** **32/67 TC** (Hoàn thành **47.8%** chương trình) *   **Môn đang học (HK4):** 4 môn (11 TC) - Kết quả chưa có.  ### ⚠️ **Lưu ý quan trọng trước khi đăng ký:** Bạn đang có **6 môn bắt buộc chưa học theo đúng tiến trình chuẩn** (thường là học ở các kỳ trước). Đây là các môn cần được **ưu tiên đăng ký học lại ngay** để không bị chậm lịch tốt nghiệp.  ---  ### ???? **Gợi ý môn học nên đăng ký cho kỳ tiếp theo (HK5):**  Dựa trên tiến trình, mình gợi ý bạn nên tập trung đăng ký các môn **bắt buộc bị trễ** và một số môn **có thể học trước**. Tổng tín chỉ gợi ý là **17 TC** (bạn có thể điều chỉnh cho phù hợp với giới hạn **9-16 TC/kỳ**).  | Ưu tiên | Môn học (Mã) | Số TC | Nhóm | Lý do gợi ý | Trạng thái lớp | | :--- | :--- | :--- | :--- | :--- | :--- | | **1** | **Kế toán quản trị 1 (TXFIM431)** | 4 | Bắt buộc | ⚠️ **Môn bắt buộc HK3** - Bạn đã bỏ lỡ, cần học ngay. | Chưa có lớp - Cần liên hệ Phòng Đào tạo | | **2** | **Phân tích hoạt động kinh doanh (TXFIM482)** | 3 | Bắt buộc | ⚠️ **Môn bắt buộc HK4** - Bạn đang trễ tiến độ. | Chưa có lớp - Cần liên hệ Phòng Đào tạo | | **3** | **Kế toán máy (TXFIM484)** | 4 | Bắt buộc | Môn bắt buộc HK5 - Có thể học trước để giảm tải kỳ sau. | Chưa có lớp - Cần liên hệ Phòng Đào tạo | | **4** | **Đề án kế toán tài chính (TXFIM485)** | 1 | Bắt buộc | Môn bắt buộc HK5 - Có thể học trước, số TC thấp. | Chưa có lớp - Cần liên hệ Phòng Đào tạo | | **5** | **Kiểm toán nội bộ (TXFIM0318)** | 3 | Tự chọn 3 | Cần chọn **1 trong 2** môn nhóm này để đủ yêu cầu. | Chưa có lớp - Cần liên hệ Phòng Đào tạo | | **5** | **Kiểm toán tài chính (TXFIM354)** | 3 | Tự chọn 3 | Cần chọn **1 trong 2** môn nhóm này để đủ yêu cầu. | Chưa có lớp - Cần liên hệ Phòng Đào tạo |  **???? Lời khuyên từ Mentor:** 1.  **Ưu tiên tối đa 2 môn bắt buộc bị trễ (ưu tiên 1 & 2)**. Hãy **liên hệ ngay với Phòng Đào tạo của Viện** để biết lịch mở lớp các môn này. 2.  Với GPA hiện tại khá thấp (**1.86**), bạn nên cân nhắc đăng ký số TC vừa phải (khoảng **9-12 TC**) để có thể tập trung học tốt, nâng điểm. 3.  Nhớ **hoàn thành tốt 4 môn đang học ở HK4** này, vì điểm các môn này sẽ ảnh hưởng trực tiếp đến việc bạn có thoát khỏi cảnh báo học vụ hay không.  **???? Bạn có muốn mình phân tích kỹ hơn về:** *   Lộ trình tốt nghiệp dự kiến nếu bạn học với tốc độ 9, 12 hay 16 TC/kỳ? *   Cách cải thiện GPA hiệu quả?  Có gì chưa rõ cứ hỏi mình tiếp nha! Chúc bạn lên kế hoạch học tập thật tốt ????', '2026-03-15 01:29:51'),
(8, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'user', 'hi', '2026-03-15 01:30:51'),
(9, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'assistant', 'Chào bạn! Mình là Trợ lý ảo của Viện công nghệ giáo dục và Đào tạo mở. Bạn cần hỗ trợ gì không?', '2026-03-15 01:30:53'),
(10, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'user', 'bạn là ai', '2026-03-15 01:30:59'),
(11, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'assistant', 'Mình là bot được tạo ra để hỗ trợ bạn về các thông tin học tập và đào tạo tại trường Viện Công Nghệ giáo dục và Đào tạo mở nhé!', '2026-03-15 01:31:01'),
(12, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'user', 'tôi vui quá', '2026-03-15 01:31:15'),
(13, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'assistant', 'Nghe vui ghê ???? Mong là bạn luôn giữ mood tốt nha!', '2026-03-15 01:31:17'),
(14, '04a3962f-0456-4f9a-9052-bb541ee3b093', 'user', 'bạn có nhớ tôi là ai ko', '2026-03-15 02:07:02'),
(15, '04a3962f-0456-4f9a-9052-bb541ee3b093', 'assistant', 'Mình là bot được tạo ra để hỗ trợ bạn về các thông tin học tập và đào tạo tại trường Viện Công Nghệ giáo dục và Đào tạo mở nhé!', '2026-03-15 02:07:04'),
(16, 'a916786d-7956-4c30-a279-f67ae03fda25', 'user', 'tôi tên là gì', '2026-03-15 02:07:48'),
(17, 'a916786d-7956-4c30-a279-f67ae03fda25', 'assistant', 'Chào **Lương Hải Dương** (HN231510604001),  Tên của bạn là **Lương Hải Dương** nha.  Có gì thắc mắc về lộ trình học hay điểm số, cứ hỏi mình nhé! Chúc bạn một ngày tốt lành ????', '2026-03-15 02:08:00'),
(18, 'cb7929a3-8aeb-44a5-91b0-06a0eecf3cf0', 'user', 'Hạng tốt nghiệp như thế nào?', '2026-03-15 02:09:25'),
(19, 'cb7929a3-8aeb-44a5-91b0-06a0eecf3cf0', 'user', 'tôi tên là gì', '2026-03-15 02:10:35'),
(20, 'cb7929a3-8aeb-44a5-91b0-06a0eecf3cf0', 'assistant', 'Chào **Lương Hải Dương** (HN231510604001),  Tên của bạn là **Lương Hải Dương** nha.  Có gì thắc mắc về lộ trình học hay điểm số, cứ hỏi mình nhé! Chúc bạn một ngày tốt lành ????', '2026-03-15 02:10:45'),
(21, 'a916786d-7956-4c30-a279-f67ae03fda25', 'user', 'bạn nhớ tên tôi ko', '2026-03-15 02:24:15'),
(22, 'a916786d-7956-4c30-a279-f67ae03fda25', 'assistant', 'Câu này nằm ngoài phạm vi hỗ trợ của mình ???? Bạn hỏi lại nội dung liên quan học tập nha.', '2026-03-15 02:24:20'),
(23, 'a916786d-7956-4c30-a279-f67ae03fda25', 'user', 'tôi tên là gì', '2026-03-15 02:24:41'),
(24, 'a916786d-7956-4c30-a279-f67ae03fda25', 'assistant', 'Chào **Lương Hải Dương** (HN231510604001),  Tên của bạn là **Lương Hải Dương** nha.  Có gì thắc mắc về lộ trình học hay điểm số, cứ hỏi mình nhé! Chúc bạn một ngày tốt lành ????', '2026-03-15 02:24:52'),
(25, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'user', 'hiih', '2026-03-15 02:26:01'),
(26, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'assistant', 'Chào bạn! ????  Mình thấy bạn đang rất vui nè! Có gì thắc mắc về học tập, quy chế hay thủ tục gì ở Viện mình không? Cứ hỏi mình nha, mình sẵn sàng giải đáp!  Ví dụ bạn có thể hỏi mình về: - Các **ngành đào tạo** hiện có và dự kiến. - **Địa điểm thi** kết thúc học phần ở đâu. - Điều kiện để **chuyển ngành** hoặc **học hai chương trình**.  Có gì cứ hỏi mình nhé! Si diu ờ gêenn ????✨', '2026-03-15 02:26:14'),
(27, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'user', 'bạn tra thông tin bạn HN231510604002 này cho tôi với', '2026-03-15 02:27:20'),
(28, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'assistant', 'Chào **Nguyễn Thị Hà** (HN231510604002),  Mình đã tra cứu thông tin của bạn trong hệ thống. Dưới đây là tóm tắt tình hình học tập hiện tại của bạn:  ### ???? **Thông tin cá nhân & Chương trình** *   **Ngành:** Kinh tế Công nghiệp (Chuyên ngành Kế toán doanh nghiệp công nghiệp) *   **Hình thức:** Đào tạo từ xa *   **Trạng thái:** **Bỏ học** *   **Năm dự kiến tốt nghiệp:** 2029  ### ???? **Tình hình học tập** *   **Điểm trung bình tích lũy (GPA):** **0.00** *   **Tín chỉ đã tích lũy:** **0/67 TC** (Hoàn thành **0.0%** chương trình) *   **Số môn đã học:** 0 môn *   **Số môn nợ (đã học nhưng trượt):** 0 môn *   **Số môn chưa học theo tiến trình:** 19 môn bắt buộc + 4 môn tự chọn cần chọn thêm.  ⚠️ **Lưu ý quan trọng:** 1.  **Trạng thái \"Bỏ học\"** có nghĩa là bạn đã ngừng tham gia chương trình. Để có thể tiếp tục học tập, bạn **cần liên hệ ngay với Phòng Đào tạo của Viện ETALI** để được tư vấn về thủ tục nhập học lại (nếu có). 2.  Với GPA hiện tại là **0.00**, bạn chưa đáp ứng điều kiện GPA tối thiểu để tốt nghiệp là **2.00**.  ### ???? **Lời khuyên & Hướng dẫn tiếp theo** Nếu bạn muốn quay lại học tập, bạn cần: 1.  **Liên hệ Viện ETALI** để làm rõ thủ tục nhập học lại và lập kế hoạch học tập mới. 2.  Ưu tiên đăng ký các môn học cơ bản của **Học kỳ 1** (nếu được phép học tiếp) để bắt đầu tích lũy điểm.  **Thông tin liên hệ Viện ETALI:** *   **Địa chỉ:** Số 666 đường 3/2, P Tích Lương, TP Thái Nguyên (Nhà A6). *   **Hotline:** 0965.300.822 *   **Website:** `https://etali.edu.vn/`(https://etali.edu.vn/)  Mong bạn sớm liên hệ để được hỗ trợ cụ thể nhé! Chúc bạn một ngày tốt lành ????', '2026-03-15 02:27:49'),
(29, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'user', 'chuẩn', '2026-03-15 02:28:06'),
(30, 'f612d750-6271-4b64-8c0e-75a30a1e78ce', 'assistant', 'hehe, quá khen, quá khen ????.', '2026-03-15 02:28:10'),
(31, '885949bb-cbc5-49d7-970d-1ac63825560f', 'user', 'bạn tra cho tôi về bạn này SG243510604001', '2026-03-15 02:29:30'),
(32, '885949bb-cbc5-49d7-970d-1ac63825560f', 'assistant', 'Chào **Nguyễn Thị Công Kim Duyên (SG243510604001)**,  Mình đã tra cứu thông tin học tập của bạn. Dưới đây là bảng tổng hợp tình hình hiện tại:  ### ???? **Tổng quan học tập** | Thông tin | Chi tiết | | :--- | :--- | | **Trạng thái** | **Bỏ học** | | **Chương trình** | Trung cấp Kế toán doanh nghiệp công nghiệp (Hình thức Từ xa) | | **Năm nhập học** | 2024 | | **GPA tích lũy** | **0.00** | | **Tín chỉ đã đạt** | **0 / 80 TC** (0.0%) | | **Số môn đã học** | 0 môn | | **Số môn nợ** | 0 môn (Chưa học môn nào nên chưa có môn trượt) |  ### ⚠️ **Tình trạng hiện tại & Cảnh báo** 1.  **Trạng thái \"Bỏ học\"**: Hồ sơ của bạn hiện đang ở trạng thái này. Để có thể tiếp tục học tập, bạn **cần liên hệ ngay với Phòng Đào tạo của Viện ETALI** để làm rõ thủ tục và điều kiện được quay lại học (nếu có). 2.  **Tiến độ rất chậm**: Bạn đang ở **học kỳ 1, năm 1** nhưng chưa học và đạt bất kỳ tín chỉ nào. Điều này ảnh hưởng rất lớn đến lộ trình tốt nghiệp. 3.  **Dự kiến tốt nghiệp**: Với tiến độ hiện tại, thời gian dự kiến tốt nghiệp là **năm 2031**. Tuy nhiên, đây là dự kiến khi bạn bắt đầu học và có tiến độ bình thường.  ### ???? **Các môn cần học (Theo chương trình chuẩn HK1)** Do chưa học môn nào, bạn cần ưu tiên đăng ký các môn bắt buộc của học kỳ đầu tiên: - TXBT001 - Nhập môn Internet và E-learning (3TC) - TXBT002 - Phát triển kỹ năng cá nhân (3TC) - TXFIM208 - Quản trị học (3TC) - TXFIM205 - Kinh tế học vĩ mô (3TC) - TXFIM434 - Kiểm toán căn bản (3TC)  ### ???? **Lời khuyên & Hướng dẫn tiếp theo** - **Bước 1 (Quan trọng nhất)**: Liên hệ ngay với **Viện CNGD&ĐTM (ETALI)** để xin tư vấn về việc **phục hồi trạng thái học tập** và các bước cần làm tiếp theo. - **Website Viện**: `https://etali.edu.vn/`(https://etali.edu.vn/) - **Fanpage**: `https://www.facebook.com/people/Viện-Công-nghệ-Giáo-dục-và-Đào-tạo-mở/61564332042919/`(https://www.facebook.com/people/Viện-Công-nghệ-Giáo-dục-và-Đào-tạo-mở/61564332042919/) - **Bước 2**: Sau khi được xác nhận quay lại học, hãy đăng ký học lại từ các môn cơ bản của học kỳ 1 để lấy lại nền tảng. - **Bước 3**: Lên kế hoạch học tập chăm chỉ, đảm bảo điểm trung bình tích lũy đạt **tối thiểu 2.00** để đủ điều kiện xét tốt nghiệp sau này.  Mọi thắc mắc về thủ tục, bạn cứ liên hệ trực tiếp với Viện để được hướng dẫn chính xác nhất nhé. Chúc bạn sớm ổn định lại việc học! ????', '2026-03-15 02:30:11'),
(33, '0f2632db-29b6-4ac9-bc61-8c0d3f87c44a', 'user', 'tôi có điểm như này đã ổn chưa HN232510604003', '2026-03-15 02:55:41'),
(34, '0f2632db-29b6-4ac9-bc61-8c0d3f87c44a', 'assistant', 'Chào **Nguyễn Thị Thu Hằng (HN232510604003)**, ????  Mình xem qua điểm số và tình hình học tập của bạn rồi. Nói thẳng thì **chưa ổn** đâu bạn ơi, và bạn cần phải cải thiện gấp để không bị ảnh hưởng đến việc tốt nghiệp.  Dưới đây là phân tích chi tiết cho bạn:  ### ???? Tình hình học tập hiện tại *   **Điểm TB tích lũy (GPA):** **1.82** (Xếp loại **Yếu**) *   **Điều kiện tốt nghiệp:** GPA tích lũy tối thiểu phải đạt **2.00**. *   **Cảnh báo học vụ:** Bạn đang ở **Mức 3 - Cần cải thiện**. *   **Tiến độ:** Bạn mới hoàn thành **17.9%** chương trình (**12/67** tín chỉ).  ### ⚠️ Vấn đề chính cần giải quyết NGAY 1.  **Điểm GPA thấp dưới chuẩn:** Đây là vấn đề nghiêm trọng nhất. Nếu không kéo GPA lên **>= 2.0**, bạn sẽ **không đủ điều kiện xét tốt nghiệp** dù có học hết môn. 2.  **Môn nợ bắt buộc:** Bạn đang trượt môn **TXFIM352 - Nghiệp vụ ngân hàng thương mại (2TC)**. Đây là môn bắt buộc, bạn **phải học lại và thi đạt**. 3.  **Học chậm so với tiến trình:** Bạn đang học học kỳ 4 nhưng còn rất nhiều môn bắt buộc của các học kỳ 1, 2, 3 chưa học. Điều này gây áp lực lớn lên các kỳ sau.  ### ???? Lời khuyên hành động từ Mentor *   **Ưu tiên số 1 - Kéo điểm GPA:** Ở các môn bạn đang học kỳ này (HK4), hãy cố gắng tối đa để đạt điểm cao (từ **C** trở lên). Điểm cao của các môn mới sẽ giúp kéo điểm tích lũy lên nhanh hơn. *   **Ưu tiên số 2 - Đăng ký học lại môn trượt:** Liên hệ với Phòng Đào tạo để đăng ký học lại môn **Nghiệp vụ ngân hàng thương mại** ở kỳ gần nhất có mở lớp. *   **Lên kế hoạch học tập dày đặc:** Với **55 tín chỉ còn lại**, bạn cần lên kế hoạch đăng ký học nhiều hơn. Nếu mỗi kỳ học trung bình 12 tín chỉ, bạn sẽ cần thêm **khoảng 5 học kỳ nữa** (dự kiến tốt nghiệp năm 2029). *   **Tham gia tư vấn học tập:** Hãy làm theo khuyến nghị hệ thống: tập trung vào môn bắt buộc và tham gia các buổi tư vấn học tập của Viện để được hướng dẫn lộ trình cụ thể.  ### ???? Bảng điểm các môn đã hoàn thành (Đạt) Để bạn biết mình đang đứng ở đâu và cần cải thiện bao nhiêu:  | Môn học | Số TC | Điểm 10 | Điểm chữ | Điểm 4 | Trạng thái | | :--- | :--- | :--- | :--- | :--- | :--- | | **TXBT001 - Nhập môn Internet và E-learning** ⭐ | 3 | 9.54 | A | 4.0 | Đạt | | TXBT002 - Phát triển kỹ năng cá nhân | 3 | 4.3 | D | 1.0 | Đạt | | TXFIM353 - Kế toán thuế | 3 | 5.3 | D+ | 1.5 | Đạt | | TXFIM356 - Kế toán quốc tế | 3 | 5.97 | C | 2.0 | Đạt |  **???? Mấu chốt là:** Bạn có 1 môn điểm rất tốt (A), nhưng các môn còn lại điểm khá thấp (D, D+, C), kéo GPA xuống. Cần phấn đấu để điểm các môn mới đạt từ **C (2.0)** trở lên.  **Tóm lại:** Tình hình hiện tại chưa ổn, nhưng HOÀN TOÀN có thể cứu vãn nếu bạn **hành động ngay và quyết tâm**. Hãy tập trung cao độ cho kỳ học này và lên kế hoạch đăng ký học bù những môn còn thiếu.  Có gì chưa rõ hoặc cần mình gợi ý kế hoạch học kỳ tới, bạn cứ hỏi lại nha! ????  Chúc bạn học tốt và sớm cải thiện điểm số! ????', '2026-03-15 02:56:35'),
(35, 'b9aa9b5c-b647-4ee8-a252-f18a01fb944c', 'user', 'Hạng tốt nghiệp như thế nào?', '2026-03-15 15:29:33'),
(36, 'b9aa9b5c-b647-4ee8-a252-f18a01fb944c', 'assistant', 'Chào **Lương Hải Dương** (HN231510604001),  Mình giải thích về hạng tốt nghiệp cho bạn nha ????  Hạng tốt nghiệp được xác định dựa trên **Điểm trung bình tích lũy (GPA) toàn khóa học** của bạn. Cụ thể như sau:  | Hạng tốt nghiệp | Điểm trung bình tích lũy (Thang 4) | | :--- | :--- | | **Xuất sắc** | Từ **3.60** đến **4.00** | | **Giỏi** | Từ **3.20** đến cận **3.59** | | **Khá** | Từ **2.50** đến cận **3.20** | | **Trung bình** | Từ **2.00** đến cận **2.50** |  (Theo QC số 222 ngày 18/02/2025)  ⚠️ **Lưu ý quan trọng:** Hạng **Xuất sắc** và **Giỏi** có thể bị **giảm một mức** nếu bạn rơi vào một trong các trường hợp, ví dụ: - Có số tín chỉ các học phần phải **học lại và học cải thiện** vượt quá **5%** so với tổng số tín chỉ toàn chương trình.  ???? **Tình hình hiện tại của bạn:** - **GPA tích lũy hiện tại:** **1.86** (Xếp loại học lực: **Yếu**). - **GPA điều kiện tốt nghiệp tối thiểu:** **2.00**. - **Tiến độ:** Bạn đã hoàn thành **47.8%** chương trình (32/67 TC).  ???? **Để cải thiện hạng tốt nghiệp, bạn cần:** 1.  **Ưu tiên số 1:** Nâng GPA tích lũy lên ít nhất **2.00** để đủ điều kiện xét tốt nghiệp. 2.  Tập trung học tốt các môn đang học và sắp tới để kéo điểm tổng thể lên các mức **Khá (2.5)** hoặc cao hơn.  Có gì chưa rõ về cách tính điểm hay lộ trình học để cải thiện GPA, bạn cứ hỏi mình thêm nha! Chúc bạn học tốt! ????', '2026-03-15 15:30:12'),
(37, 'b9aa9b5c-b647-4ee8-a252-f18a01fb944c', 'user', 'Các đối tượng tuyển sinh', '2026-03-15 15:52:30'),
(38, 'b9aa9b5c-b647-4ee8-a252-f18a01fb944c', 'assistant', 'Chào **Lương Hải Dương** (HN231510604001),  Dựa trên Quy chế tuyển sinh, các đối tượng dự tuyển được xác định tại thời điểm xét tuyển (trước khi công bố kết quả chính thức).  Tuy nhiên, trong Context bạn cung cấp, **chỉ có một phần của Điều 10 và Điều 13** về đối tượng tuyển sinh, xét tuyển thẳng và ưu tiên. Thông tin chưa đầy đủ để liệt kê toàn bộ danh sách các đối tượng.  Dưới đây là những đối tượng **có thể tìm thấy** trong các đoạn Context liên quan:  **1. Đối tượng dự tuyển (theo Điều 10):** *   Đối tượng được xác định tại thời điểm xét tuyển (chi tiết cụ thể chưa có trong Context).  **2. Đối tượng được xét tuyển thẳng (theo Điều 13):** *   Anh hùng lao động, Anh hùng lực lượng vũ trang nhân dân, Chiến sĩ thi đua toàn quốc đã tốt nghiệp đại học. *   Thí sinh tham gia đội tuyển quốc gia thi đấu tại các giải quốc tế chính thức (như Thế vận hội Olympic, SEA Games...), thời gian đoạt giải không quá **4 năm**.  **3. Đối tượng ưu tiên xét tuyển (theo Điều 13 - phần phụ lục):** *   Chỉ huy trưởng, Chỉ huy phó ban chỉ huy quân sự cấp xã; Thôn đội trưởng, Trung đội trưởng Dân quân tự vệ nòng cốt đã hoàn thành nghĩa vụ từ **12 tháng** trở lên (ưu tiên trong **18 tháng** kể từ ngày xuất ngũ).  ⚠️ **Lưu ý quan trọng:** *   Đây chỉ là một phần thông tin. Để biết **danh sách đầy đủ và chính xác nhất** các đối tượng tuyển sinh, điều kiện kèm theo và phương thức áp dụng cho từng năm, bạn cần tham khảo **Đề án tuyển sinh** chính thức của Trường.  ???? **Gợi ý cho bạn:** Bạn có thể tìm Đề án tuyển sinh mới nhất trên: *   **Website Viện ETALI:** `https://etali.edu.vn/`(https://etali.edu.vn/) *   **Fanpage ETALI:** `https://www.facebook.com/people/Viện-Công-nghệ-Giáo-dục-và-Đào-tạo-mở/61564332042919/`(https://www.facebook.com/people/Viện-Công-nghệ-Giáo-dục-và-Đào-tạo-mở/61564332042919/)  Nếu bạn đang tìm hiểu để thi lại hoặc giới thiệu cho người khác, việc tra cứu đề án là cần thiết để tránh sai sót nhé!  Có gì chưa rõ về quá trình học tập hiện tại của bạn, cứ hỏi mình nha! ????', '2026-03-15 15:53:15'),
(39, '9ce86ffd-455f-4a87-9986-d0a43b956ca8', 'user', 'Các đối tượng tuyển sinh', '2026-03-15 16:00:47'),
(40, '9ce86ffd-455f-4a87-9986-d0a43b956ca8', 'assistant', 'Chào **Nguyễn Thị Thu Hằng (HN232510604003)**,    Mình nói gọn cho bạn dễ hiểu nha ????  Theo Quy chế đào tạo, **đối tượng dự tuyển** được xác định tại thời điểm xét tuyển (trước khi công bố kết quả xét tuyển chính thức) và phải đáp ứng các điều kiện sau:  ✅ **Điều kiện chung:** - Đạt ngưỡng đầu vào theo quy định. - Có đủ sức khỏe để học tập theo quy định hiện hành. - Có đủ thông tin cá nhân, hồ sơ dự tuyển theo quy định.  ???? **Đối tượng xét tuyển thẳng và ưu tiên** (liệt kê đầy đủ theo quy chế): 1. Anh hùng lao động, Anh hùng lực lượng vũ trang nhân dân, Chiến sĩ thi đua toàn quốc đã tốt nghiệp đại học. 2. Thí sinh tham gia đội tuyển quốc gia thi đấu tại các giải quốc tế chính thức (Giải vô địch thế giới, Cúp thế giới, Thế vận hội Olympic, Đại hội Thể thao châu Á, Giải vô địch châu Á, Cúp châu Á, Giải vô địch Đông Nam Á, Đại hội Thể thao Đông Nam Á, Cúp Đông Nam Á) với thời gian đoạt giải không quá **4 năm** tính tới thời điểm xét tuyển thẳng. 3. Đối tượng chính sách ưu tiên: Chỉ huy trưởng, Chỉ huy phó ban chỉ huy quân sự xã, phường, thị trấn; Thôn đội trưởng, Trung đội trưởng Dân quân tự vệ nòng cốt đã hoàn thành nghĩa vụ từ **12 tháng** trở lên, dự thi vào ngành Quân sự cơ sở (thời hạn ưu tiên tối đa **18 tháng** kể từ ngày xuất ngũ).  ???? **Lưu ý:** - Trường sẽ quy định cụ thể hơn trong **Đề án tuyển sinh** từng năm về đối tượng, điều kiện dự tuyển cho từng phương thức tuyển sinh. - Bạn có thể xem chi tiết trong Đề án tuyển sinh của Trường để biết thêm thông tin cập nhật nhất.  Hy vọng thông tin trên giúp bạn nắm rõ! Nếu cần hỗ trợ thêm về lộ trình học hay đăng ký môn, cứ hỏi mình nha ????  Chúc bạn học tốt! ????', '2026-03-15 16:01:32'),
(41, '6649fef2-a101-48a5-9281-16d431e990b2', 'user', 'các khu vực ưu tiên', '2026-03-15 16:58:37'),
(42, '6649fef2-a101-48a5-9281-16d431e990b2', 'assistant', 'Chào bạn,  Mình giải thích nhanh về các khu vực ưu tiên trong tuyển sinh theo quy chế nhé ✨  Theo quy định, có **3 khu vực ưu tiên** chính với mức điểm cộng khác nhau:  ✅ **Khu vực 1 (KV1)**: Cộng **0.75 điểm**. *   Bao gồm: Các xã khu vực I, II, III và các xã có thôn đặc biệt khó khăn thuộc vùng dân tộc và miền núi; các xã đặc biệt khó khăn vùng bãi ngang ven biển và hải đảo; các xã đặc biệt khó khăn, xã biên giới, xã an toàn khu vào diện đầu tư của Chương trình 135.  ✅ **Khu vực 2 nông thôn (KV2-NT)**: Cộng **0.5 điểm**. *   Quy chế có đề cập đến khu vực này, tuy nhiên phần mô tả chi tiết không được trình bày cụ thể trong văn bản.  ✅ **Khu vực 2 (KV2)**: Cộng **0.25 điểm**. *   Bao gồm: Các thị xã, thành phố trực thuộc tỉnh; các thị xã, huyện ngoại thành của thành phố trực thuộc Trung ương (trừ các xã thuộc KV1).  ✅ **Khu vực 3 (KV3)**: **Không được cộng điểm ưu tiên**. *   Bao gồm: Các địa phương không thuộc KV1, KV2, KV3.  (Theo QC số 222 ngày 18/02/2025)  ???? **Lưu ý quan trọng**: *   Điểm ưu tiên khu vực được xác định dựa trên **nơi thường trú** của thí sinh. *   Quân nhân, công an được cử đi dự tuyển có quy định riêng về cách tính khu vực ưu tiên dựa trên thời gian đóng quân.  Hy vọng thông tin trên giúp bạn hiểu rõ! Nếu cần hỗ trợ thêm về các chính sách học tập, cứ hỏi mình nha ????  Bye bye nhaaa ????', '2026-03-15 16:59:10'),
(43, '6649fef2-a101-48a5-9281-16d431e990b2', 'user', 'Hạng tốt nghiệp như thế nào?', '2026-03-15 22:42:51'),
(44, '6649fef2-a101-48a5-9281-16d431e990b2', 'assistant', 'Chào **Nguyễn Thị Thu Hằng (HN232510604003)**,    Hạng tốt nghiệp được xác định dựa trên **điểm trung bình tích lũy (GPA)** toàn khóa học, cụ thể như sau:  | Hạng tốt nghiệp | Điểm trung bình tích lũy (Thang 4) | |----------------|-------------------------------------| | **Xuất sắc**   | Từ **3.60** đến **4.00**            | | **Giỏi**       | Từ **3.20** đến cận **3.59**        | | **Khá**        | Từ **2.50** đến cận **3.20**        | | **Trung bình** | Từ **2.00** đến cận **2.50**        |  *(Theo QC số 222 ngày 18/02/2025)*  ---  **Lưu ý quan trọng:** ⚠️ Hạng **Xuất sắc** hoặc **Giỏi** sẽ bị **giảm một mức** nếu: - Số tín chỉ các học phần phải **học lại và học cải thiện** vượt quá **5%** so với tổng số tín chỉ toàn chương trình.  ---  **Tình hình hiện tại của bạn:** - **GPA tích lũy hiện tại:** **1.82** (Xếp loại học lực: **Yếu**) - **Điều kiện GPA để tốt nghiệp:** Tối thiểu **2.00** (Hạng Trung bình).  ???? Để đạt hạng tốt nghiệp cao hơn, bạn cần tập trung nâng điểm các môn sắp tới và ưu tiên **học lại môn đã trượt** (TXFIM352) để cải thiện GPA nhé!  **Mình có thể hỗ trợ gì thêm cho bạn không?** - Bạn muốn mình phân tích kế hoạch học tập để cải thiện GPA không? - Hay bạn cần giải thích thêm về quy định học lại/học cải thiện?  Chúc bạn sớm cải thiện kết quả học tập! ????✨', '2026-03-15 22:43:26'),
(45, '6649fef2-a101-48a5-9281-16d431e990b2', 'user', 'cho tôi hỏi về các khu vực tuyển sinh và các mức điểm cộng thêm', '2026-03-15 23:43:28'),
(46, '6649fef2-a101-48a5-9281-16d431e990b2', 'assistant', 'Chào **Nguyễn Thị Thu Hằng (HN232510604003)**,    Mình giải thích nhanh về khu vực tuyển sinh và điểm cộng thêm theo quy chế hiện hành nha ????  ### 1️⃣ **Khu vực tuyển sinh** Khu vực của thí sinh được xác định theo: - **Địa điểm trường** mà thí sinh đã học **lâu nhất** trong thời gian học cấp THPT (hoặc trung cấp). - Nếu thời gian học tại các khu vực tương đương nhau → xác định theo khu vực của trường **học sau cùng**.  **Các trường hợp được hưởng ưu tiên khu vực theo nơi thường trú** (nếu thuộc một trong các nhóm sau): - Học sinh có nơi thường trú (trong thời gian học cấp THPT/trung cấp) **trên 18 tháng** tại: + Các xã khu vực III, xã có thôn đặc biệt khó khăn thuộc vùng dân tộc và miền núi. + Các xã đặc biệt khó khăn vùng bãi ngang ven biển và hải đảo. - Thí sinh có nơi thường trú **từ 3 năm trở lên**, học 3 năm và tốt nghiệp THPT tại **các huyện nghèo** theo quy định của Chính phủ.  ### 2️⃣ **Mức điểm ưu tiên (điểm cộng thêm)** - Điểm ưu tiên là **số điểm chênh lệch** giữa mức điểm trúng tuyển của nhóm được ưu tiên so với mức điểm bình thường. - **Mức điểm ưu tiên là 1,0 điểm** (trong năm tốt nghiệp THPT/trung cấp) áp dụng cho các trường hợp: + Thí sinh thuộc diện **tuyển thẳng, ưu tiên xét tuyển** (theo khoản 1, 2 Điều 13) nhưng **không dùng quyền tuyển thẳng**, chỉ dùng ưu tiên xét tuyển. - **Lưu ý quan trọng:** ⚠️ Nếu thí sinh thuộc **nhiều diện đối tượng chính sách** → chỉ được tính **một mức điểm ưu tiên cao nhất**. ⚠️ Điểm ưu tiên được tính trên **thang điểm 10** của tổ hợp môn xét tuyển (không nhân hệ số). Nếu phương thức tuyển sinh dùng thang điểm khác → điểm ưu tiên sẽ được **quy đổi tương đương**.  ### ???? **Lời khuyên từ mentor** Thông tin này thường được áp dụng trong giai đoạn **xét tuyển đầu vào**. Nếu bạn đang quan tâm đến **chính sách học bổng, hỗ trợ học phí** hoặc **điều kiện xét tốt nghiệp**, mình có thể giải thích thêm nha.  *(Theo QC số 222 ngày 18/02/2025)*  Có gì chưa rõ cứ hỏi mình tiếp nha! Chúc bạn học tốt ????', '2026-03-15 23:44:14'),
(47, '0400335d-0281-43a7-b089-463971318e02', 'user', 'các khu vực ưu tiên đc cộng bao nhiêu điểm vậy', '2026-03-15 23:50:38'),
(48, '0400335d-0281-43a7-b089-463971318e02', 'assistant', 'Chào Nguyễn Thị Thu Hằng (HN232510604003),  Mình giải thích nhanh về điểm cộng ưu tiên theo khu vực cho bạn nha ????  Theo Quy chế, điểm ưu tiên khu vực được áp dụng như sau:  ✅ **Các mức điểm cộng:** *   **Khu vực 1 (KV1):** Cộng **0,75 điểm**. *   **Khu vực 2 nông thôn (KV2-NT):** Cộng **0,5 điểm**. *   **Khu vực 2 (KV2):** Cộng **0,25 điểm**. *   **Khu vực 3 (KV3):** Không được cộng điểm ưu tiên.  ⚠️ **Lưu ý quan trọng:** *   Điểm này được tính trên tổng điểm 3 môn theo thang điểm 10. *   Nếu bạn thuộc nhiều diện ưu tiên (khu vực và đối tượng), bạn chỉ được hưởng **mức điểm ưu tiên cao nhất**, không cộng dồn. *   Điểm ưu tiên sẽ được điều chỉnh giảm dần nếu tổng điểm thi của bạn từ **22,5 điểm** trở lên (trên thang 30).  ???? **Mẹo nhỏ:** Để biết chính xác khu vực ưu tiên của mình, bạn cần xác định theo trường THPT đã học lâu nhất hoặc nơi thường trú. Chi tiết các xã thuộc khu vực ưu tiên được quy định trong Phụ lục của Quy chế.  Nếu bạn cần hỗ trợ thêm về học tập hay tiến độ, cứ hỏi mình nhé! Chúc bạn một ngày tốt lành ????', '2026-03-15 23:51:09'),
(49, 'c6ad8211-d4c2-4ac8-8228-64a8483ab39c', 'user', 'hello', '2026-03-16 00:23:25'),
(50, 'c6ad8211-d4c2-4ac8-8228-64a8483ab39c', 'assistant', 'Chào bạn! Mình là Trợ lý ảo của Viện công nghệ giáo dục và Đào tạo mở. Bạn cần hỗ trợ gì không?', '2026-03-16 00:23:29'),
(51, '67b06cc1-8d94-4986-8c3d-716d2f19d1ae', 'user', 'các khu vực ưu tiên và điểm cộng thêm', '2026-03-16 09:48:10'),
(52, '67b06cc1-8d94-4986-8c3d-716d2f19d1ae', 'assistant', 'Chào **Lương Hải Dương** (HN231510604001),  Mình giải thích nhanh về các khu vực ưu tiên và điểm cộng thêm theo quy chế tuyển sinh nha ????  Theo quy định, có 2 chính sách ưu tiên chính:  ### 1. Ưu tiên theo khu vực Áp dụng cho thí sinh học và tốt nghiệp THPT tại các khu vực. Mức điểm cộng như sau: *   **Khu vực 1 (KV1):** Cộng **0,75 điểm**. *   **Khu vực 2 nông thôn (KV2-NT):** Cộng **0,5 điểm**. *   **Khu vực 2 (KV2):** Cộng **0,25 điểm**. *   **Khu vực 3 (KV3):** Không được cộng điểm ưu tiên.  **???? Lưu ý quan trọng:** *   Khu vực 1 bao gồm các xã đặc biệt khó khăn thuộc vùng dân tộc, miền núi, ven biển, hải đảo, biên giới, an toàn khu theo các chương trình của Chính phủ. *   Quân nhân, công an được cử đi dự tuyển sẽ được hưởng ưu tiên khu vực nơi đóng quân từ **18 tháng** trở lên, hoặc theo nơi thường trú trước khi nhập ngũ (tùy khu vực nào có mức ưu tiên cao hơn).  ### 2. Ưu tiên theo đối tượng chính sách Được chia thành 2 nhóm với mức điểm cộng khác nhau: *   **Nhóm UT1** (đối tượng 01-04): Cộng **2,0 điểm**. *   **Nhóm UT2** (đối tượng 05-07): Cộng **1,0 điểm**.  **⚠️ Lưu ý:** *   Nếu thuộc nhiều đối tượng hoặc cả ưu tiên khu vực lẫn đối tượng, bạn **chỉ được cộng một mức điểm ưu tiên cao nhất**. *   Với thí sinh đạt tổng điểm từ **22,5** trở lên (trên thang 30), điểm ưu tiên sẽ được giảm theo công thức: `Điểm ưu tiên = `(30 - Tổng điểm đạt được)/7,5` x Mức điểm ưu tiên`.  ---  ???? **Lời khuyên cho bạn:** Thông tin này chủ yếu áp dụng cho công tác tuyển sinh. Với tình hình học tập hiện tại, bạn nên tập trung vào việc cải thiện điểm số và hoàn thành các môn học còn thiếu để đạt điều kiện tốt nghiệp (GPA tích lũy >= **2.00**) nhé.  Nếu bạn cần tìm hiểu về tiến độ học tập, các môn còn nợ, hay lộ trình tốt nghiệp của mình, cứ hỏi mình nha! ????  Chúc bạn học tốt! ????', '2026-03-16 09:49:07'),
(53, '67b06cc1-8d94-4986-8c3d-716d2f19d1ae', 'user', 'mình là học sinh đã tốt nghiệp cấp 3, mình quan tâm cntt thì mình nên học ngành nào', '2026-03-16 09:50:36'),
(54, '67b06cc1-8d94-4986-8c3d-716d2f19d1ae', 'assistant', 'Chào **Lương Hải Dương** (HN231510604001),  Mình thấy bạn đang học ngành Kinh tế Công nghiệp, nhưng bạn lại hỏi về việc chọn ngành CNTT phải không? ????  Dựa trên quy chế tuyển sinh, mình có thể liệt kê các đối tượng xét tuyển thẳng và ưu tiên xét tuyển để bạn tham khảo. Tuy nhiên, thông tin về **danh sách cụ thể các ngành đào tạo CNTT** hiện chưa được quy định chi tiết trong văn bản quy chế này.  Để biết chính xác các ngành CNTT nào đang tuyển sinh, chỉ tiêu và yêu cầu đầu vào, bạn nên:  1.  **Truy cập website chính thức của Viện ETALI**: `https://etali.edu.vn/`(https://etali.edu.vn/) để xem thông tin tuyển sinh mới nhất. 2.  **Theo dõi Fanpage ETALI**: `https://www.facebook.com/people/Viện-Công-nghệ-Giáo-dục-và-Đào-tạo-mở/61564332042919/`(https://www.facebook.com/people/Viện-Công-nghệ-Giáo-dục-và-Đào-tạo-mở/61564332042919/) để cập nhật nhanh các thông báo.  ???? **Lời khuyên cho bạn:** Nếu bạn thực sự quan tâm và muốn chuyển hướng sang CNTT, hãy tìm hiểu kỹ chương trình đào tạo, cơ hội việc làm của từng ngành (như Khoa học máy tính, Kỹ thuật phần mềm, Mạng máy tính,...) để có lựa chọn phù hợp nhất với sở thích và năng lực của mình nhé.  Còn về việc học hiện tại, bạn nhớ tập trung cải thiện GPA để đạt điều kiện tốt nghiệp (**>= 2.00**) nha! Có gì thắc mắc thêm cứ hỏi mình.  Chúc bạn sớm tìm được hướng đi phù hợp! ????', '2026-03-16 09:51:11'),
(55, '991a1b59-3285-42c6-9c95-e7bf8ccd4deb', 'user', 'mình là học sinh đã tốt nghiệp cấp 3, mình quan tâm cntt thì mình nên học ngành nào', '2026-03-16 09:51:56'),
(56, '991a1b59-3285-42c6-9c95-e7bf8ccd4deb', 'assistant', 'Chào bạn,  Dựa trên quy chế tuyển sinh, mình sẽ liệt kê các đối tượng được **xét tuyển thẳng và ưu tiên xét tuyển** để bạn tham khảo nhé ????  **Các đối tượng xét tuyển thẳng và ưu tiên xét tuyển bao gồm:**  1.  **Thí sinh đoạt giải** nhất, nhì, ba trong: *   Kỳ thi chọn học sinh giỏi quốc gia, quốc tế. *   Thi khoa học, kỹ thuật cấp quốc gia, quốc tế do Bộ GDĐT tổ chức. *   **Thời gian đoạt giải:** Không quá **3 năm** tính tới thời điểm xét tuyển.  2.  **Thí sinh đoạt giải chính thức** trong các cuộc thi nghệ thuật quốc tế về ca, múa, nhạc, mỹ thuật được Bộ Văn hóa, Thể thao và Du lịch công nhận. *   **Thời gian đoạt giải:** Không quá **4 năm** tính tới thời điểm xét tuyển.  3.  **Thí sinh đoạt giải** nhất, nhì, ba tại các kỳ thi tay nghề khu vực ASEAN và thi tay nghề quốc tế do Bộ Lao động - Thương binh và Xã hội cử đi. *   **Thời gian đoạt giải:** Không quá **3 năm** tính tới thời điểm xét tuyển.  4.  **Thí sinh đoạt giải khuyến khích** trong kỳ thi chọn học sinh giỏi quốc gia hoặc **giải tư** trong cuộc thi khoa học, kỹ thuật cấp quốc gia. *   **Điều kiện:** Dự tuyển vào ngành phù hợp với môn thi hoặc nội dung đề tài dự thi đã đoạt giải. *   **Thời gian đoạt giải:** Không quá **3 năm** tính tới thời điểm xét tuyển.  5.  **Thí sinh có nơi thường trú từ 3 năm trở lên, học 3 năm và tốt nghiệp THPT tại các huyện nghèo** theo quy định của Chính phủ.  6.  **Thí sinh là người nước ngoài** có kết quả kiểm tra kiến thức và năng lực Tiếng Việt đáp ứng quy định.  7.  **Giáo viên** đã giảng dạy đủ **3 năm trở lên** dự tuyển vào các ngành đào tạo giáo viên.  8.  **Y tá, dược tá, hộ lý, y sĩ, điều dưỡng viên, hộ sinh viên, kỹ thuật viên, người có bằng trung cấp Dược** đã công tác đủ **3 năm trở lên** dự tuyển vào đúng ngành tốt nghiệp thuộc lĩnh vực sức khỏe.  ???? **Lời khuyên cho bạn:** Nếu bạn thuộc một trong các đối tượng trên, hãy chuẩn bị hồ sơ chứng minh (giấy khen, quyết định công nhận, xác nhận công tác...) theo đúng thời gian quy định. Thông tin chi tiết về ngành tuyển, chỉ tiêu và hồ sơ cụ thể sẽ được Trường công bố trong **Đề án tuyển sinh** hàng năm.  ???? Bạn có thể quan tâm thêm: *   Quy định về **học liên thông** từ trình độ khác lên đại học. *   Các **học phần thực hành, thí nghiệm** sẽ được tổ chức như thế nào.  Chúc bạn sớm tìm được ngành học phù hợp! ????', '2026-03-16 09:52:47');

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `chat_users`
--

CREATE TABLE `chat_users` (
  `user_id` varchar(100) NOT NULL,
  `ma_sv` varchar(20) DEFAULT NULL,
  `ho_ten` varchar(100) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `last_seen` datetime DEFAULT current_timestamp(),
  `is_guest` tinyint(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `chat_users`
--

INSERT INTO `chat_users` (`user_id`, `ma_sv`, `ho_ten`, `created_at`, `last_seen`, `is_guest`) VALUES
('user_bi17mr78', 'HN231510604001', 'Lương Hải Dương', '2026-03-15 01:29:51', '2026-03-16 09:51:11', 0),
('user_fteis43h', 'SG243510604001', 'Nguyễn Thị Công Kim Duyên', '2026-03-15 02:30:11', '2026-03-15 02:30:11', 0),
('user_o3uvkomu', 'HN232510604003', 'Nguyễn Thị Thu Hằng', '2026-03-15 02:56:35', '2026-03-16 00:23:29', 0),
('user_vz3zhriv', NULL, NULL, '2026-03-16 09:51:56', '2026-03-16 09:52:47', 1);

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `chuong_trinh_dao_tao`
--

CREATE TABLE `chuong_trinh_dao_tao` (
  `ma_ctdt` varchar(20) NOT NULL,
  `ma_nganh` varchar(20) NOT NULL,
  `ma_he` varchar(20) NOT NULL,
  `loai_lien_thong` varchar(50) DEFAULT NULL,
  `hinh_thuc_dao_tao` varchar(50) DEFAULT NULL,
  `tong_tin_chi` int(11) NOT NULL,
  `tong_hoc_ky` int(11) NOT NULL,
  `tin_chi_toi_thieu_moi_ky` int(11) NOT NULL,
  `tin_chi_toi_da_moi_ky` int(11) NOT NULL,
  `dieu_kien_tot_nghiep_gpa` decimal(3,2) DEFAULT NULL,
  `ma_chuyen_nganh` varchar(20) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `chuong_trinh_dao_tao`
--

INSERT INTO `chuong_trinh_dao_tao` (`ma_ctdt`, `ma_nganh`, `ma_he`, `loai_lien_thong`, `hinh_thuc_dao_tao`, `tong_tin_chi`, `tong_hoc_ky`, `tin_chi_toi_thieu_moi_ky`, `tin_chi_toi_da_moi_ky`, `dieu_kien_tot_nghiep_gpa`, `ma_chuyen_nganh`) VALUES
('KTCN-CĐĐ', '510604', 'CĐ', 'Cao đẳng đúng', 'Từ xa', 67, 6, 9, 16, 2.00, '12345'),
('KTCN-CĐG', '510604', 'CĐ', 'Cao đẳng gần ', 'Từ xa', 79, 6, 9, 16, 2.00, '12345'),
('KTCN-CĐX', '510604', 'CĐ', 'Cao đẳng xa', 'Từ xa', 97, 7, 9, 16, 2.00, '12345'),
('KTCN-ĐHG', '510604', 'ĐH', 'Đại học gần', 'Từ xa', 67, 6, 9, 16, 2.00, '12345'),
('KTCN-ĐHX', '510604', 'ĐH', 'Đại học xa', 'Từ xa', 85, 7, 9, 16, 2.00, '12345'),
('KTCN-TCĐ', '510604', 'TC', 'Trung cấp đúng', 'Từ xa', 80, 6, 9, 16, 2.00, '12345'),
('KTCN-TCG', '510604', 'TC', 'Trung cấp gần', 'Từ xa', 109, 8, 9, 16, 2.00, '12345'),
('KTCN-TCX', '510604', 'TC', 'Trung cấp xa', 'Từ xa', 109, 8, 9, 16, 2.00, '12345'),
('KTCN-THPT', '510604', 'THPT', 'Không liên thông', 'Từ xa', 123, 12, 9, 16, 2.00, '12345');

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `chuyen_nganh`
--

CREATE TABLE `chuyen_nganh` (
  `ma_chuyen_nganh` varchar(20) NOT NULL,
  `ten_chuyen_nganh` varchar(200) NOT NULL,
  `ma_nganh` varchar(20) NOT NULL,
  `mo_ta` varchar(500) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `chuyen_nganh`
--

INSERT INTO `chuyen_nganh` (`ma_chuyen_nganh`, `ten_chuyen_nganh`, `ma_nganh`, `mo_ta`) VALUES
('12345', 'Kế toán doanh nghiệp công nghiệp', '510604', NULL);

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `dang_ky_lop_hp`
--

CREATE TABLE `dang_ky_lop_hp` (
  `ma_dang_ky` int(11) NOT NULL,
  `ma_sv` varchar(20) NOT NULL,
  `ma_lop_hp` varchar(20) NOT NULL,
  `nam_hoc` varchar(20) NOT NULL,
  `hoc_ky` int(11) NOT NULL,
  `loai_dang_ky` varchar(20) NOT NULL,
  `ngay_dang_ky` datetime DEFAULT current_timestamp(),
  `trang_thai` varchar(20) DEFAULT 'Chờ duyệt'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `dang_ky_lop_hp`
--

INSERT INTO `dang_ky_lop_hp` (`ma_dang_ky`, `ma_sv`, `ma_lop_hp`, `nam_hoc`, `hoc_ky`, `loai_dang_ky`, `ngay_dang_ky`, `trang_thai`) VALUES
(1, 'HN231510604003', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(2, 'HN231510604003', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(3, 'HN231510604003', 'LHP_TXFIM204_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(4, 'HN231510604003', 'LHP_TXFIM206_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(5, 'HN231510604003', 'LHP_TXFIM208_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(6, 'HN231510604003', 'LHP_TXFIM214_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(7, 'HN231510604003', 'LHP_TXFIM205_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(8, 'HN231510604003', 'LHP_TXFIM331_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(9, 'HN231510604003', 'LHP_TXFIM434_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(10, 'HN231510604003', 'LHP_TXFIM319_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(11, 'HN231510604003', 'LHP_TXFIM352_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(12, 'HN231510604003', 'LHP_TXFIM334_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(13, 'HN231510604003', 'LHP_TXFIM320_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(14, 'HN231510604003', 'LHP_TXFIM353_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(15, 'HN231510604003', 'LHP_TXFIM0388_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(16, 'HN231510604003', 'LHP_TXFIM356_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(17, 'SG243510604002', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(18, 'SG243510604002', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(19, 'SG243510604002', 'LHP_TXFIM208_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(20, 'SG243510604002', 'LHP_TXFIM214_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(21, 'SG243510604002', 'LHP_TXFIM222_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(22, 'SG243510604002', 'LHP_TXFIM353_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(23, 'SG243510604002', 'LHP_TXFIM356_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(24, 'SG243510604002', 'LHP_TXFIM0545_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(25, 'SG243510604002', 'LHP_TXFIM539_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(26, 'SG243510604002', 'LHP_TXFIM0303_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(27, 'SG243510604002', 'LHP_TXFIM0302_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(28, 'HN244510604006', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(29, 'HN244510604006', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(30, 'HN244510604006', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(31, 'HN244510604006', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(32, 'HN244510604006', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(33, 'HN244510604006', 'LHP_TXBAS123_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(34, 'HN244510604006', 'LHP_TXENG112_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(35, 'HN244510604006', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(36, 'HN244510604006', 'LHP_TXBAS0210_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(37, 'HN244510604006', 'LHP_TXFIM207_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(38, 'HN244510604006', 'LHP_TXBAS215_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(39, 'HN244510604006', 'LHP_TXENG113_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(40, 'HN244510604006', 'LHP_TXFIM205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(41, 'HN244510604006', 'LHP_TXELE0205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(42, 'HN244510604006', 'LHP_TXBAS305_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(43, 'HN244510604006', 'LHP_TXENG217_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(44, 'HN244510604006', 'LHP_TXFIM330_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(45, 'HN244510604006', 'LHP_TXFIM214_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(46, 'HN244510604006', 'LHP_TXFIM0308_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(47, 'HN232510604001', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(48, 'HN232510604001', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(49, 'HN232510604001', 'LHP_TXFIM214_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(50, 'HN232510604001', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(51, 'HN232510604001', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(52, 'HN232510604001', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(53, 'HN232510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(54, 'HN232510604001', 'LHP_TXFIM331_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(55, 'HN232510604001', 'LHP_TXELE0205_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(56, 'HN232510604001', 'LHP_TXFIM206_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(57, 'HN232510604001', 'LHP_TXFIM205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(58, 'HN232510604001', 'LHP_TXFIM434_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(59, 'HN232510604001', 'LHP_TXFIM319_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(60, 'HN232510604001', 'LHP_TXFIM0308_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(61, 'HN232510604001', 'LHP_TXFIM208_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(62, 'HN232510604001', 'LHP_TXFIM320_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(63, 'HN232510604001', 'LHP_TXFIM353_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(64, 'HN232510604001', 'LHP_TXFIM0388_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(65, 'HN232510604001', 'LHP_TXFIM356_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(66, 'HN244510604002', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(67, 'HN244510604002', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(68, 'HN244510604002', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(69, 'HN244510604002', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(70, 'HN244510604002', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(71, 'HN244510604002', 'LHP_TXBAS123_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(72, 'HN244510604002', 'LHP_TXENG112_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(73, 'HN244510604002', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(74, 'HN244510604002', 'LHP_TXBAS0210_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(75, 'HN244510604002', 'LHP_TXFIM207_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(76, 'HN244510604002', 'LHP_TXBAS215_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(77, 'HN244510604002', 'LHP_TXENG113_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(78, 'HN244510604002', 'LHP_TXFIM205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(79, 'HN244510604002', 'LHP_TXELE0205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(80, 'HN244510604002', 'LHP_TXBAS305_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(81, 'HN244510604002', 'LHP_TXENG217_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(82, 'HN244510604002', 'LHP_TXFIM330_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(83, 'HN244510604002', 'LHP_TXFIM214_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(84, 'HN244510604002', 'LHP_TXFIM0308_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(85, 'HN241510604001', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(86, 'HN241510604001', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(87, 'HN241510604001', 'LHP_TXFIM204_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(88, 'HN241510604001', 'LHP_TXFIM206_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(89, 'HN241510604001', 'LHP_TXFIM208_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(90, 'HN241510604001', 'LHP_TXFIM214_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(91, 'HN241510604001', 'LHP_TXFIM205_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(92, 'HN241510604001', 'LHP_TXFIM331_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(93, 'HN241510604001', 'LHP_TXFIM434_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(94, 'HN241510604001', 'LHP_TXFIM319_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(95, 'HN241510604001', 'LHP_TXFIM352_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(96, 'HN241510604001', 'LHP_TXFIM334_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(97, 'HN241510604001', 'LHP_TXFIM320_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(98, 'HN241510604001', 'LHP_TXFIM353_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(99, 'HN241510604001', 'LHP_TXFIM0388_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(100, 'HN241510604001', 'LHP_TXFIM356_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(101, 'HN242510604004', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(102, 'HN242510604004', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(103, 'HN242510604004', 'LHP_TXFIM353_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(104, 'HN242510604004', 'LHP_TXFIM352_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(105, 'HN242510604004', 'LHP_TXFIM356_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(106, 'HN242510604004', 'LHP_TXFIM0545_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(107, 'HN242510604004', 'LHP_TXFIM539_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(108, 'HN242510604004', 'LHP_TXFIM0303_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(109, 'HN242510604004', 'LHP_TXFIM0302_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(110, 'HN234510604004', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(111, 'HN234510604004', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(112, 'HN234510604004', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(113, 'HN234510604004', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(114, 'HN234510604004', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(115, 'HN234510604004', 'LHP_TXBAS123_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(116, 'HN234510604004', 'LHP_TXENG112_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(117, 'HN234510604004', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(118, 'HN234510604004', 'LHP_TXBAS0210_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(119, 'HN234510604004', 'LHP_TXFIM207_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(120, 'HN234510604004', 'LHP_TXBAS215_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(121, 'HN234510604004', 'LHP_TXENG113_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(122, 'HN234510604004', 'LHP_TXFIM205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(123, 'HN234510604004', 'LHP_TXELE0205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(124, 'HN234510604004', 'LHP_TXBAS305_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(125, 'HN234510604004', 'LHP_TXENG217_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(126, 'HN234510604004', 'LHP_TXFIM330_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(127, 'HN234510604004', 'LHP_TXFIM214_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(128, 'HN234510604004', 'LHP_TXFIM0308_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(129, 'HN242510604003', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(130, 'HN242510604003', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(131, 'HN242510604003', 'LHP_TXFIM214_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(132, 'HN242510604003', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(133, 'HN242510604003', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(134, 'HN242510604003', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(135, 'HN242510604003', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(136, 'HN242510604003', 'LHP_TXFIM331_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(137, 'HN242510604003', 'LHP_TXELE0205_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(138, 'HN242510604003', 'LHP_TXFIM206_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(139, 'HN242510604003', 'LHP_TXFIM205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(140, 'HN242510604003', 'LHP_TXFIM434_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(141, 'HN242510604003', 'LHP_TXFIM319_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(142, 'HN242510604003', 'LHP_TXFIM0308_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(143, 'HN242510604003', 'LHP_TXFIM208_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(144, 'HN242510604003', 'LHP_TXFIM320_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(145, 'HN242510604003', 'LHP_TXFIM353_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(146, 'HN242510604003', 'LHP_TXFIM0388_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(147, 'HN242510604003', 'LHP_TXFIM356_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(148, 'HN231510604001', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(149, 'HN231510604001', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(150, 'HN231510604001', 'LHP_TXFIM331_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(151, 'HN231510604001', 'LHP_TXFIM206_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(152, 'HN231510604001', 'LHP_TXFIM434_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(153, 'HN231510604001', 'LHP_TXFIM353_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(154, 'HN231510604001', 'LHP_TXFIM319_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(155, 'HN231510604001', 'LHP_TXFIM208_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(156, 'HN231510604001', 'LHP_TXFIM0388_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(157, 'HN231510604001', 'LHP_TXFIM356_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(158, 'HN231510604001', 'LHP_TXFIM320_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(159, 'HN231510604001', 'LHP_TXFIM0545_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(160, 'HN231510604001', 'LHP_TXFIM539_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(161, 'HN231510604001', 'LHP_TXFIM0303_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(162, 'HN231510604001', 'LHP_TXFIM0302_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(163, 'HN234510604003', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(164, 'HN234510604003', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(165, 'HN234510604003', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(166, 'HN234510604003', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(167, 'HN234510604003', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(168, 'HN234510604003', 'LHP_TXBAS123_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(169, 'HN234510604003', 'LHP_TXENG112_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(170, 'HN234510604003', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(171, 'HN234510604003', 'LHP_TXBAS0210_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(172, 'HN234510604003', 'LHP_TXFIM207_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(173, 'HN234510604003', 'LHP_TXBAS215_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(174, 'HN234510604003', 'LHP_TXENG113_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(175, 'HN234510604003', 'LHP_TXFIM205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(176, 'HN234510604003', 'LHP_TXELE0205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(177, 'HN234510604003', 'LHP_TXBAS305_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(178, 'HN234510604003', 'LHP_TXENG217_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(179, 'HN234510604003', 'LHP_TXFIM330_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(180, 'HN234510604003', 'LHP_TXFIM214_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(181, 'HN234510604003', 'LHP_TXFIM0308_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(182, 'HN242510604001', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(183, 'HN242510604001', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(184, 'HN242510604001', 'LHP_TXFIM204_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(185, 'HN242510604001', 'LHP_TXFIM206_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(186, 'HN242510604001', 'LHP_TXFIM208_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(187, 'HN242510604001', 'LHP_TXFIM214_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(188, 'HN242510604001', 'LHP_TXFIM205_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(189, 'HN242510604001', 'LHP_TXFIM331_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(190, 'HN242510604001', 'LHP_TXFIM434_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(191, 'HN242510604001', 'LHP_TXFIM319_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(192, 'HN242510604001', 'LHP_TXFIM352_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(193, 'HN242510604001', 'LHP_TXFIM334_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(194, 'HN242510604001', 'LHP_TXFIM320_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(195, 'HN242510604001', 'LHP_TXFIM353_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(196, 'HN242510604001', 'LHP_TXFIM0388_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(197, 'HN242510604001', 'LHP_TXFIM356_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(198, 'SG234510604001', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(199, 'SG234510604001', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(200, 'SG234510604001', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(201, 'SG234510604001', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(202, 'SG234510604001', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(203, 'SG234510604001', 'LHP_TXBAS123_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(204, 'SG234510604001', 'LHP_TXENG112_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(205, 'SG234510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(206, 'SG234510604001', 'LHP_TXBAS0210_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(207, 'SG234510604001', 'LHP_TXFIM207_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(208, 'SG234510604001', 'LHP_TXBAS215_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(209, 'SG234510604001', 'LHP_TXENG113_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(210, 'SG234510604001', 'LHP_TXFIM205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(211, 'SG234510604001', 'LHP_TXELE0205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(212, 'SG234510604001', 'LHP_TXBAS305_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(213, 'SG234510604001', 'LHP_TXENG217_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(214, 'SG234510604001', 'LHP_TXFIM330_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(215, 'SG234510604001', 'LHP_TXFIM214_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(216, 'SG234510604001', 'LHP_TXFIM0308_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(217, 'HN244510604004', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(218, 'HN244510604004', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(219, 'HN244510604004', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(220, 'HN244510604004', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(221, 'HN244510604004', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(222, 'HN244510604004', 'LHP_TXBAS123_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(223, 'HN244510604004', 'LHP_TXENG112_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(224, 'HN244510604004', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(225, 'HN244510604004', 'LHP_TXBAS0210_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(226, 'HN244510604004', 'LHP_TXFIM207_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(227, 'HN244510604004', 'LHP_TXBAS215_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(228, 'HN244510604004', 'LHP_TXENG113_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(229, 'HN244510604004', 'LHP_TXFIM205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(230, 'HN244510604004', 'LHP_TXELE0205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(231, 'HN244510604004', 'LHP_TXBAS305_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(232, 'HN244510604004', 'LHP_TXENG217_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(233, 'HN244510604004', 'LHP_TXFIM330_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(234, 'HN244510604004', 'LHP_TXFIM214_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(235, 'HN244510604004', 'LHP_TXFIM0308_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(236, 'HN244510604001', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(237, 'HN244510604001', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(238, 'HN244510604001', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(239, 'HN244510604001', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(240, 'HN244510604001', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(241, 'HN244510604001', 'LHP_TXBAS123_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(242, 'HN244510604001', 'LHP_TXENG112_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(243, 'HN244510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(244, 'HN244510604001', 'LHP_TXBAS0210_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(245, 'HN244510604001', 'LHP_TXFIM207_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(246, 'HN244510604001', 'LHP_TXBAS215_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(247, 'HN244510604001', 'LHP_TXENG113_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(248, 'HN244510604001', 'LHP_TXFIM205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(249, 'HN244510604001', 'LHP_TXELE0205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(250, 'HN244510604001', 'LHP_TXBAS305_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(251, 'HN244510604001', 'LHP_TXENG217_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(252, 'HN244510604001', 'LHP_TXFIM330_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(253, 'HN244510604001', 'LHP_TXFIM214_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(254, 'HN244510604001', 'LHP_TXFIM0308_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(255, 'HN243510604002', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(256, 'HN243510604002', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(257, 'HN243510604002', 'LHP_TXFIM208_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(258, 'HN243510604002', 'LHP_TXFIM214_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(259, 'HN243510604002', 'LHP_TXFIM222_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(260, 'HN243510604002', 'LHP_TXFIM353_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(261, 'HN243510604002', 'LHP_TXFIM356_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(262, 'HN243510604002', 'LHP_TXFIM0545_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(263, 'HN243510604002', 'LHP_TXFIM539_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(264, 'HN243510604002', 'LHP_TXFIM0303_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(265, 'HN243510604002', 'LHP_TXFIM0302_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(266, 'HN234510604002', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(267, 'HN234510604002', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(268, 'HN234510604002', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(269, 'HN234510604002', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(270, 'HN234510604002', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(271, 'HN234510604002', 'LHP_TXBAS123_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(272, 'HN234510604002', 'LHP_TXENG112_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(273, 'HN234510604002', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(274, 'HN234510604002', 'LHP_TXBAS0210_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(275, 'HN234510604002', 'LHP_TXFIM207_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(276, 'HN234510604002', 'LHP_TXBAS215_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(277, 'HN234510604002', 'LHP_TXENG113_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(278, 'HN234510604002', 'LHP_TXFIM205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(279, 'HN234510604002', 'LHP_TXELE0205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(280, 'HN234510604002', 'LHP_TXBAS305_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(281, 'HN234510604002', 'LHP_TXENG217_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(282, 'HN234510604002', 'LHP_TXFIM330_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(283, 'HN234510604002', 'LHP_TXFIM214_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(284, 'HN234510604002', 'LHP_TXFIM0308_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(285, 'HN243510604003', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(286, 'HN243510604003', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(287, 'HN243510604003', 'LHP_TXFIM208_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(288, 'HN243510604003', 'LHP_TXFIM214_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(289, 'HN243510604003', 'LHP_TXFIM222_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(290, 'HN243510604003', 'LHP_TXFIM353_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(291, 'HN243510604003', 'LHP_TXFIM356_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(292, 'HN243510604003', 'LHP_TXFIM0545_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(293, 'HN243510604003', 'LHP_TXFIM539_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(294, 'HN243510604003', 'LHP_TXFIM0303_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(295, 'HN243510604003', 'LHP_TXFIM0302_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(296, 'SG233510604001', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(297, 'SG233510604001', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(298, 'SG233510604001', 'LHP_TXFIM208_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(299, 'SG233510604001', 'LHP_TXFIM214_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(300, 'SG233510604001', 'LHP_TXFIM222_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(301, 'SG233510604001', 'LHP_TXFIM353_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(302, 'SG233510604001', 'LHP_TXFIM356_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(303, 'SG233510604001', 'LHP_TXFIM0545_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(304, 'SG233510604001', 'LHP_TXFIM539_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(305, 'SG233510604001', 'LHP_TXFIM0303_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(306, 'SG233510604001', 'LHP_TXFIM0302_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(307, 'HN243510604001', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(308, 'HN243510604001', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(309, 'HN243510604001', 'LHP_TXFIM208_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(310, 'HN243510604001', 'LHP_TXFIM214_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(311, 'HN243510604001', 'LHP_TXFIM222_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(312, 'HN243510604001', 'LHP_TXFIM353_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(313, 'HN243510604001', 'LHP_TXFIM356_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(314, 'HN243510604001', 'LHP_TXFIM0545_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(315, 'HN243510604001', 'LHP_TXFIM539_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(316, 'HN243510604001', 'LHP_TXFIM0303_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(317, 'HN243510604001', 'LHP_TXFIM0302_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(318, 'HN232510604002', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(319, 'HN232510604002', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(320, 'HN232510604002', 'LHP_TXFIM204_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(321, 'HN232510604002', 'LHP_TXFIM214_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(322, 'HN232510604002', 'LHP_TXELE0205_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(323, 'HN232510604002', 'LHP_TXFIM205_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(324, 'HN232510604002', 'LHP_TXFIM205_3', '2024-2025', 3, 'Học lại', '2026-03-06 23:18:02', 'Đã duyệt'),
(325, 'HN232510604002', 'LHP_TXFIM353_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(326, 'HN232510604002', 'LHP_TXFIM356_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(327, 'HN232510604002', 'LHP_TXFIM0545_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(328, 'HN232510604002', 'LHP_TXFIM539_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(329, 'HN232510604002', 'LHP_TXFIM0303_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(330, 'HN232510604002', 'LHP_TXFIM0302_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(331, 'HN232510604003', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(332, 'HN232510604003', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(333, 'HN232510604003', 'LHP_TXFIM353_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(334, 'HN232510604003', 'LHP_TXFIM352_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(335, 'HN232510604003', 'LHP_TXFIM356_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(336, 'HN232510604003', 'LHP_TXFIM0545_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(337, 'HN232510604003', 'LHP_TXFIM539_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(338, 'HN232510604003', 'LHP_TXFIM0303_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(339, 'HN232510604003', 'LHP_TXFIM0302_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(340, 'HN234510604001', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(341, 'HN234510604001', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(342, 'HN234510604001', 'LHP_TXFIM205_3', '2024-2025', 2, 'Học lại', '2026-03-06 23:18:02', 'Đã duyệt'),
(343, 'HN234510604001', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(344, 'HN234510604001', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(345, 'HN234510604001', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(346, 'HN234510604001', 'LHP_TXBAS123_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(347, 'HN234510604001', 'LHP_TXENG112_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(348, 'HN234510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(349, 'HN234510604001', 'LHP_TXBAS0210_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(350, 'HN234510604001', 'LHP_TXFIM207_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(351, 'HN234510604001', 'LHP_TXBAS215_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(352, 'HN234510604001', 'LHP_TXELE0205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(353, 'HN234510604001', 'LHP_TXBAS305_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(354, 'HN234510604001', 'LHP_TXFIM330_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(355, 'HN234510604001', 'LHP_TXFIM214_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(356, 'HN234510604001', 'LHP_TXFIM0308_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(357, 'HN241510604003', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(358, 'HN241510604003', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(359, 'HN241510604003', 'LHP_TXFIM205_3', '2024-2025', 2, 'Học lại', '2026-03-06 23:18:02', 'Đã duyệt'),
(360, 'HN241510604003', 'LHP_TXFIM204_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(361, 'HN241510604003', 'LHP_TXFIM204_2', '2024-2025', 2, 'Học lại', '2026-03-06 23:18:02', 'Đã duyệt'),
(362, 'HN241510604003', 'LHP_TXFIM206_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(363, 'HN241510604003', 'LHP_TXFIM208_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(364, 'HN241510604003', 'LHP_TXFIM216_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(365, 'HN241510604003', 'LHP_TXFIM216_3', '2024-2025', 3, 'Học lại', '2026-03-06 23:18:02', 'Đã duyệt'),
(366, 'HN241510604003', 'LHP_TXFIM214_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(367, 'HN241510604003', 'LHP_TXFIM331_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(368, 'HN241510604003', 'LHP_TXFIM434_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(369, 'HN241510604003', 'LHP_TXFIM319_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(370, 'HN241510604003', 'LHP_TXFIM352_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(371, 'HN241510604003', 'LHP_TXFIM334_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(372, 'HN241510604003', 'LHP_TXFIM353_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(373, 'HN241510604003', 'LHP_TXFIM0388_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(374, 'HN241510604003', 'LHP_TXFIM356_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(375, 'SG242510604001', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(376, 'SG242510604001', 'LHP_TXFIM216_3', '2024-2025', 2, 'Học lại', '2026-03-06 23:18:02', 'Đã duyệt'),
(377, 'SG242510604001', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(378, 'SG242510604001', 'LHP_TXFIM204_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(379, 'SG242510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 'Học lại', '2026-03-06 23:18:02', 'Đã duyệt'),
(380, 'SG242510604001', 'LHP_TXFIM214_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(381, 'SG242510604001', 'LHP_TXELE0205_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(382, 'SG242510604001', 'LHP_TXELE0205_3', '2024-2025', 3, 'Học lại', '2026-03-06 23:18:02', 'Đã duyệt'),
(383, 'SG242510604001', 'LHP_TXFIM205_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(384, 'SG242510604001', 'LHP_TXFIM353_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(385, 'SG242510604001', 'LHP_TXFIM356_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(386, 'SG242510604001', 'LHP_TXFIM0545_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(387, 'SG242510604001', 'LHP_TXFIM539_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(388, 'SG242510604001', 'LHP_TXFIM0303_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(389, 'SG242510604001', 'LHP_TXFIM0302_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(390, 'SG244510604001', 'LHP_TXBT001_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(391, 'SG244510604001', 'LHP_TXBT002_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(392, 'SG244510604001', 'LHP_TXFIM0101_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(393, 'SG244510604001', 'LHP_TXFIM0102_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(394, 'SG244510604001', 'LHP_TXELE0205_3', '2024-2025', 2, 'Học lại', '2026-03-06 23:18:02', 'Đã duyệt'),
(395, 'SG244510604001', 'LHP_TXFIM0103_1', '2024-2025', 1, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(396, 'SG244510604001', 'LHP_TXBAS123_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(397, 'SG244510604001', 'LHP_TXENG112_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(398, 'SG244510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(399, 'SG244510604001', 'LHP_TXBAS0210_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(400, 'SG244510604001', 'LHP_TXFIM207_2', '2024-2025', 2, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(401, 'SG244510604001', 'LHP_TXBAS215_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(402, 'SG244510604001', 'LHP_TXENG113_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(403, 'SG244510604001', 'LHP_TXFIM205_3', '2024-2025', 3, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(404, 'SG244510604001', 'LHP_TXENG217_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(405, 'SG244510604001', 'LHP_TXFIM214_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt'),
(406, 'SG244510604001', 'LHP_TXFIM0308_4', '2024-2025', 4, 'Bình thường', '2026-03-06 23:18:02', 'Đã duyệt');

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `gpa_sinh_vien`
--

CREATE TABLE `gpa_sinh_vien` (
  `ma_gpa` int(11) NOT NULL,
  `ma_sv` varchar(20) NOT NULL,
  `nam_hoc` varchar(20) NOT NULL,
  `hoc_ky` int(11) NOT NULL,
  `gpa_hoc_ky` decimal(3,2) DEFAULT NULL,
  `gpa_tich_luy` decimal(3,2) DEFAULT NULL,
  `tong_tin_chi_dat` int(11) DEFAULT NULL,
  `tong_tin_chi_dang_ky` int(11) DEFAULT NULL,
  `ngay_cap_nhat` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `gpa_sinh_vien`
--

INSERT INTO `gpa_sinh_vien` (`ma_gpa`, `ma_sv`, `nam_hoc`, `hoc_ky`, `gpa_hoc_ky`, `gpa_tich_luy`, `tong_tin_chi_dat`, `tong_tin_chi_dang_ky`, `ngay_cap_nhat`) VALUES
(1, 'HN231510604003', '2024-2025', 1, 2.13, 2.13, 12, 12, '2026-03-20 19:02:54'),
(5, 'HN231510604003', '2024-2025', 2, 2.17, 2.14, 21, 9, '2026-03-20 19:02:54'),
(8, 'HN231510604003', '2024-2025', 3, 2.23, 2.17, 32, 11, '2026-03-20 19:02:54'),
(12, 'SG243510604002', '2024-2025', 1, 1.83, 1.83, 9, 9, '2026-03-20 19:02:54'),
(15, 'SG243510604002', '2024-2025', 2, 1.80, 1.82, 14, 5, '2026-03-20 19:02:54'),
(17, 'SG243510604002', '2024-2025', 3, 2.00, 1.88, 20, 6, '2026-03-20 19:02:54'),
(19, 'HN244510604006', '2024-2025', 1, 1.96, 1.96, 12, 12, '2026-03-20 19:02:54'),
(24, 'HN244510604006', '2024-2025', 2, 2.23, 2.10, 25, 13, '2026-03-20 19:02:54'),
(29, 'HN244510604006', '2024-2025', 3, 2.32, 2.17, 36, 11, '2026-03-20 19:02:54'),
(33, 'HN232510604001', '2024-2025', 1, 1.90, 1.90, 15, 15, '2026-03-20 19:02:54'),
(39, 'HN232510604001', '2024-2025', 2, 1.88, 1.89, 27, 12, '2026-03-20 19:02:54'),
(43, 'HN232510604001', '2024-2025', 3, 1.54, 1.78, 40, 13, '2026-03-20 19:02:54'),
(48, 'HN244510604002', '2024-2025', 1, 1.96, 1.96, 12, 12, '2026-03-20 19:02:54'),
(53, 'HN244510604002', '2024-2025', 2, 2.23, 2.10, 25, 13, '2026-03-20 19:02:54'),
(58, 'HN244510604002', '2024-2025', 3, 1.86, 2.03, 36, 11, '2026-03-20 19:02:55'),
(62, 'HN241510604001', '2024-2025', 1, 2.00, 2.00, 12, 12, '2026-03-20 19:02:55'),
(66, 'HN241510604001', '2024-2025', 2, 2.17, 2.07, 21, 9, '2026-03-20 19:02:55'),
(69, 'HN241510604001', '2024-2025', 3, 2.00, 2.05, 32, 11, '2026-03-20 19:02:55'),
(73, 'HN242510604004', '2024-2025', 1, 2.25, 2.25, 6, 6, '2026-03-20 19:02:55'),
(75, 'HN242510604004', '2024-2025', 2, 1.50, 2.00, 9, 3, '2026-03-20 19:02:55'),
(76, 'HN242510604004', '2024-2025', 3, 2.20, 2.07, 14, 5, '2026-03-20 19:02:55'),
(78, 'HN234510604004', '2024-2025', 1, 2.00, 2.00, 12, 12, '2026-03-20 19:02:55'),
(83, 'HN234510604004', '2024-2025', 2, 2.08, 2.04, 25, 13, '2026-03-20 19:02:55'),
(88, 'HN234510604004', '2024-2025', 3, 2.09, 2.06, 36, 11, '2026-03-20 19:02:55'),
(92, 'HN242510604003', '2024-2025', 1, 2.17, 2.17, 15, 15, '2026-03-20 19:02:55'),
(98, 'HN242510604003', '2024-2025', 2, 1.88, 2.04, 27, 12, '2026-03-20 19:02:55'),
(102, 'HN242510604003', '2024-2025', 3, 1.88, 1.99, 40, 13, '2026-03-20 19:02:55'),
(107, 'HN231510604001', '2024-2025', 1, 1.50, 1.50, 12, 12, '2026-03-20 19:02:55'),
(111, 'HN231510604001', '2024-2025', 2, 2.13, 1.81, 24, 12, '2026-03-20 19:02:55'),
(115, 'HN231510604001', '2024-2025', 3, 2.00, 1.86, 32, 8, '2026-03-20 19:02:55'),
(118, 'HN234510604003', '2024-2025', 1, 2.38, 2.38, 12, 12, '2026-03-20 19:02:55'),
(123, 'HN234510604003', '2024-2025', 2, 2.04, 2.20, 25, 13, '2026-03-20 19:02:55'),
(128, 'HN234510604003', '2024-2025', 3, 2.36, 2.25, 36, 11, '2026-03-20 19:02:55'),
(132, 'HN242510604001', '2024-2025', 1, 2.13, 2.13, 12, 12, '2026-03-20 19:02:55'),
(136, 'HN242510604001', '2024-2025', 2, 1.83, 2.00, 21, 9, '2026-03-20 19:02:55'),
(139, 'HN242510604001', '2024-2025', 3, 2.36, 2.13, 32, 11, '2026-03-20 19:02:55'),
(143, 'SG234510604001', '2024-2025', 1, 1.96, 1.96, 12, 12, '2026-03-20 19:02:55'),
(148, 'SG234510604001', '2024-2025', 2, 1.85, 1.90, 25, 13, '2026-03-20 19:02:55'),
(153, 'SG234510604001', '2024-2025', 3, 1.86, 1.89, 36, 11, '2026-03-20 19:02:55'),
(157, 'HN244510604004', '2024-2025', 1, 2.21, 2.21, 12, 12, '2026-03-20 19:02:55'),
(162, 'HN244510604004', '2024-2025', 2, 2.12, 2.16, 25, 13, '2026-03-20 19:02:55'),
(167, 'HN244510604004', '2024-2025', 3, 2.09, 2.14, 36, 11, '2026-03-20 19:02:55'),
(171, 'HN244510604001', '2024-2025', 1, 1.88, 1.88, 12, 12, '2026-03-20 19:02:55'),
(176, 'HN244510604001', '2024-2025', 2, 1.88, 1.88, 25, 13, '2026-03-20 19:02:55'),
(181, 'HN244510604001', '2024-2025', 3, 2.09, 1.94, 36, 11, '2026-03-20 19:02:55'),
(185, 'HN243510604002', '2024-2025', 1, 2.17, 2.17, 9, 9, '2026-03-20 19:02:55'),
(188, 'HN243510604002', '2024-2025', 2, 2.00, 2.11, 14, 5, '2026-03-20 19:02:55'),
(190, 'HN243510604002', '2024-2025', 3, 2.00, 2.08, 20, 6, '2026-03-20 19:02:55'),
(192, 'HN234510604002', '2024-2025', 1, 2.04, 2.04, 12, 12, '2026-03-20 19:02:55'),
(197, 'HN234510604002', '2024-2025', 2, 1.77, 1.90, 25, 13, '2026-03-20 19:02:55'),
(202, 'HN234510604002', '2024-2025', 3, 2.41, 2.06, 36, 11, '2026-03-20 19:02:55'),
(206, 'HN243510604003', '2024-2025', 1, 2.17, 2.17, 9, 9, '2026-03-20 19:02:55'),
(209, 'HN243510604003', '2024-2025', 2, 2.10, 2.14, 14, 5, '2026-03-20 19:02:55'),
(211, 'HN243510604003', '2024-2025', 3, 1.75, 2.03, 20, 6, '2026-03-20 19:02:55'),
(213, 'SG233510604001', '2024-2025', 1, 2.00, 2.00, 9, 9, '2026-03-20 19:02:55'),
(216, 'SG233510604001', '2024-2025', 2, 2.00, 2.00, 14, 5, '2026-03-20 19:02:55'),
(218, 'SG233510604001', '2024-2025', 3, 2.00, 2.00, 20, 6, '2026-03-20 19:02:55'),
(220, 'HN243510604001', '2024-2025', 1, 2.00, 2.00, 9, 9, '2026-03-20 19:02:55'),
(223, 'HN243510604001', '2024-2025', 2, 2.00, 2.00, 14, 5, '2026-03-20 19:02:55'),
(225, 'HN243510604001', '2024-2025', 3, 2.00, 2.00, 20, 6, '2026-03-20 19:02:55'),
(227, 'HN232510604002', '2024-2025', 1, 1.38, 1.38, 9, 12, '2026-03-20 19:02:55'),
(231, 'HN232510604002', '2024-2025', 2, 1.00, 1.25, 12, 6, '2026-03-20 19:02:55'),
(233, 'HN232510604002', '2024-2025', 3, 2.17, 1.75, 18, 9, '2026-03-20 19:02:55'),
(236, 'HN232510604003', '2024-2025', 1, 2.50, 2.50, 6, 6, '2026-03-20 19:02:55'),
(238, 'HN232510604003', '2024-2025', 2, 1.50, 2.17, 9, 3, '2026-03-20 19:02:55'),
(239, 'HN232510604003', '2024-2025', 3, 1.20, 1.82, 12, 5, '2026-03-20 19:02:55'),
(241, 'HN234510604001', '2024-2025', 1, 1.17, 1.63, 12, 12, '2026-03-20 19:02:55'),
(243, 'HN234510604001', '2024-2025', 2, 1.75, 1.50, 22, 16, '2026-03-20 19:02:55'),
(252, 'HN234510604001', '2024-2025', 3, 2.20, 1.61, 27, 5, '2026-03-20 19:02:55'),
(254, 'HN241510604003', '2024-2025', 1, 1.25, 2.00, 12, 12, '2026-03-20 19:02:55'),
(256, 'HN241510604003', '2024-2025', 2, 1.40, 1.75, 18, 15, '2026-03-20 19:02:55'),
(262, 'HN241510604003', '2024-2025', 3, 0.64, 1.29, 21, 14, '2026-03-20 19:02:55'),
(268, 'SG242510604001', '2024-2025', 1, 1.75, 2.60, 12, 12, '2026-03-20 19:02:55'),
(269, 'SG242510604001', '2024-2025', 2, 2.00, 2.57, 18, 12, '2026-03-20 19:02:55'),
(275, 'SG242510604001', '2024-2025', 3, 2.33, 2.44, 24, 9, '2026-03-20 19:02:55'),
(279, 'SG244510604001', '2024-2025', 1, 1.50, 1.80, 11, 12, '2026-03-20 19:02:55'),
(283, 'SG244510604001', '2024-2025', 2, 1.78, 1.66, 20, 16, '2026-03-20 19:02:55'),
(290, 'SG244510604001', '2024-2025', 3, 1.69, 1.67, 26, 8, '2026-03-20 19:02:55');

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `he_dao_tao`
--

CREATE TABLE `he_dao_tao` (
  `ma_he` varchar(20) NOT NULL,
  `ten_he` varchar(100) NOT NULL,
  `mo_ta` varchar(500) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `he_dao_tao`
--

INSERT INTO `he_dao_tao` (`ma_he`, `ten_he`, `mo_ta`) VALUES
('CĐ', 'Cao đẳng', 'Hệ đào tạo cao đẳng'),
('ĐH', 'Đại học', 'Hệ đào tạo đại học'),
('TC', 'Trung cấp', 'Hệ đào tạo trung cấp'),
('THPT', 'Trung học phổ thông', 'Tốt nghiệp trung học phổ thông');

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `hoc_ky`
--

CREATE TABLE `hoc_ky` (
  `hoc_ky` int(11) NOT NULL,
  `mo_ta` varchar(50) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `hoc_ky`
--

INSERT INTO `hoc_ky` (`hoc_ky`, `mo_ta`) VALUES
(1, 'Học kỳ 1'),
(2, 'Học kỳ 2'),
(3, 'Học kỳ 3'),
(4, 'Học kỳ 4'),
(5, 'Học kỳ 5'),
(6, 'Học kỳ 6'),
(7, 'Học kỳ 7'),
(8, 'Học kỳ 8'),
(9, 'Học kỳ 9'),
(10, 'Học kỳ 10'),
(11, 'Học kỳ 11'),
(12, 'Học kỳ 12');

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `ket_qua_hoc_tap`
--

CREATE TABLE `ket_qua_hoc_tap` (
  `ma_ket_qua` int(11) NOT NULL,
  `ma_sv` varchar(20) NOT NULL,
  `ma_lop_hp` varchar(20) NOT NULL,
  `nam_hoc` varchar(20) NOT NULL,
  `hoc_ky` int(11) NOT NULL,
  `diem_thanh_phan` decimal(4,2) DEFAULT NULL,
  `diem_thi` decimal(4,2) DEFAULT NULL,
  `diem_cuoi` decimal(4,2) DEFAULT NULL,
  `diem_chu` varchar(5) DEFAULT NULL,
  `diem_so` decimal(3,2) DEFAULT NULL,
  `lan_hoc` int(11) DEFAULT 1,
  `trang_thai` varchar(20) DEFAULT NULL,
  `ngay_cap_nhat` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `ket_qua_hoc_tap`
--

INSERT INTO `ket_qua_hoc_tap` (`ma_ket_qua`, `ma_sv`, `ma_lop_hp`, `nam_hoc`, `hoc_ky`, `diem_thanh_phan`, `diem_thi`, `diem_cuoi`, `diem_chu`, `diem_so`, `lan_hoc`, `trang_thai`, `ngay_cap_nhat`) VALUES
(1, 'HN231510604003', 'LHP_TXBT001_1', '2024-2025', 1, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(2, 'HN231510604003', 'LHP_TXBT002_1', '2024-2025', 1, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(3, 'HN231510604003', 'LHP_TXFIM204_1', '2024-2025', 1, 6.60, 6.60, 6.60, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(4, 'HN231510604003', 'LHP_TXFIM206_1', '2024-2025', 1, 5.60, 5.60, 5.60, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(5, 'HN231510604003', 'LHP_TXFIM208_2', '2024-2025', 2, 6.60, 6.60, 6.60, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(6, 'HN231510604003', 'LHP_TXFIM214_2', '2024-2025', 2, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(7, 'HN231510604003', 'LHP_TXFIM205_2', '2024-2025', 2, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(8, 'HN231510604003', 'LHP_TXFIM331_3', '2024-2025', 3, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(9, 'HN231510604003', 'LHP_TXFIM434_3', '2024-2025', 3, 6.60, 6.60, 6.60, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(10, 'HN231510604003', 'LHP_TXFIM319_3', '2024-2025', 3, 5.90, 5.90, 5.90, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(11, 'HN231510604003', 'LHP_TXFIM352_3', '2024-2025', 3, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(12, 'HN231510604003', 'LHP_TXFIM334_4', '2024-2025', 4, 5.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(13, 'HN231510604003', 'LHP_TXFIM320_4', '2024-2025', 4, 6.40, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(14, 'HN231510604003', 'LHP_TXFIM353_4', '2024-2025', 4, 6.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(15, 'HN231510604003', 'LHP_TXFIM0388_4', '2024-2025', 4, 6.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(16, 'HN231510604003', 'LHP_TXFIM356_4', '2024-2025', 4, 6.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(17, 'SG243510604002', 'LHP_TXBT001_1', '2024-2025', 1, 5.30, 5.30, 5.30, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(18, 'SG243510604002', 'LHP_TXBT002_1', '2024-2025', 1, 5.00, 5.00, 5.00, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(19, 'SG243510604002', 'LHP_TXFIM208_1', '2024-2025', 1, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(20, 'SG243510604002', 'LHP_TXFIM214_2', '2024-2025', 2, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(21, 'SG243510604002', 'LHP_TXFIM222_2', '2024-2025', 2, 5.40, 5.40, 5.40, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(22, 'SG243510604002', 'LHP_TXFIM353_3', '2024-2025', 3, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(23, 'SG243510604002', 'LHP_TXFIM356_3', '2024-2025', 3, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(24, 'SG243510604002', 'LHP_TXFIM0545_4', '2024-2025', 4, 4.50, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(25, 'SG243510604002', 'LHP_TXFIM539_4', '2024-2025', 4, 7.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(26, 'SG243510604002', 'LHP_TXFIM0303_4', '2024-2025', 4, 3.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(27, 'SG243510604002', 'LHP_TXFIM0302_4', '2024-2025', 4, 5.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(28, 'HN244510604006', 'LHP_TXBT001_1', '2024-2025', 1, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(29, 'HN244510604006', 'LHP_TXBT002_1', '2024-2025', 1, 6.90, 6.90, 6.90, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(30, 'HN244510604006', 'LHP_TXFIM0101_1', '2024-2025', 1, 5.20, 5.20, 5.20, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(31, 'HN244510604006', 'LHP_TXFIM0102_1', '2024-2025', 1, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(32, 'HN244510604006', 'LHP_TXFIM0103_1', '2024-2025', 1, 5.20, 5.20, 5.20, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(33, 'HN244510604006', 'LHP_TXBAS123_2', '2024-2025', 2, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(34, 'HN244510604006', 'LHP_TXENG112_2', '2024-2025', 2, 6.60, 6.60, 6.60, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(35, 'HN244510604006', 'LHP_TXFIM204_2', '2024-2025', 2, 6.90, 6.90, 6.90, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(36, 'HN244510604006', 'LHP_TXBAS0210_2', '2024-2025', 2, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(37, 'HN244510604006', 'LHP_TXFIM207_2', '2024-2025', 2, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(38, 'HN244510604006', 'LHP_TXBAS215_3', '2024-2025', 3, 5.40, 5.40, 5.40, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(39, 'HN244510604006', 'LHP_TXENG113_3', '2024-2025', 3, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(40, 'HN244510604006', 'LHP_TXFIM205_3', '2024-2025', 3, 6.60, 6.60, 6.60, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(41, 'HN244510604006', 'LHP_TXELE0205_3', '2024-2025', 3, 6.90, 6.90, 6.90, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(42, 'HN244510604006', 'LHP_TXBAS305_4', '2024-2025', 4, 3.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(43, 'HN244510604006', 'LHP_TXENG217_4', '2024-2025', 4, 3.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(44, 'HN244510604006', 'LHP_TXFIM330_4', '2024-2025', 4, 4.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(45, 'HN244510604006', 'LHP_TXFIM214_4', '2024-2025', 4, 5.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(46, 'HN244510604006', 'LHP_TXFIM0308_4', '2024-2025', 4, 6.50, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(47, 'HN232510604001', 'LHP_TXBT001_1', '2024-2025', 1, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(48, 'HN232510604001', 'LHP_TXBT002_1', '2024-2025', 1, 5.10, 5.10, 5.10, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(49, 'HN232510604001', 'LHP_TXFIM214_1', '2024-2025', 1, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(50, 'HN232510604001', 'LHP_TXFIM0101_1', '2024-2025', 1, 5.30, 5.30, 5.30, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(51, 'HN232510604001', 'LHP_TXFIM0102_1', '2024-2025', 1, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(52, 'HN232510604001', 'LHP_TXFIM0103_1', '2024-2025', 1, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(53, 'HN232510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(54, 'HN232510604001', 'LHP_TXFIM331_2', '2024-2025', 2, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(55, 'HN232510604001', 'LHP_TXELE0205_2', '2024-2025', 2, 5.60, 5.60, 5.60, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(56, 'HN232510604001', 'LHP_TXFIM206_2', '2024-2025', 2, 3.00, 5.00, 4.40, 'D', 1.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(57, 'HN232510604001', 'LHP_TXFIM205_3', '2024-2025', 3, 4.00, 4.00, 4.00, 'D', 1.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(58, 'HN232510604001', 'LHP_TXFIM434_3', '2024-2025', 3, 5.30, 5.30, 5.30, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(59, 'HN232510604001', 'LHP_TXFIM319_3', '2024-2025', 3, 5.80, 5.80, 5.80, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(60, 'HN232510604001', 'LHP_TXFIM0308_3', '2024-2025', 3, 5.80, 5.80, 5.80, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(61, 'HN232510604001', 'LHP_TXFIM208_3', '2024-2025', 3, 5.20, 5.20, 5.20, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(62, 'HN232510604001', 'LHP_TXFIM320_4', '2024-2025', 4, 6.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(63, 'HN232510604001', 'LHP_TXFIM353_4', '2024-2025', 4, 7.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(64, 'HN232510604001', 'LHP_TXFIM0388_4', '2024-2025', 4, 3.50, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(65, 'HN232510604001', 'LHP_TXFIM356_4', '2024-2025', 4, 4.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:54'),
(66, 'HN244510604002', 'LHP_TXBT001_1', '2024-2025', 1, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(67, 'HN244510604002', 'LHP_TXBT002_1', '2024-2025', 1, 5.10, 5.10, 5.10, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(68, 'HN244510604002', 'LHP_TXFIM0101_1', '2024-2025', 1, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(69, 'HN244510604002', 'LHP_TXFIM0102_1', '2024-2025', 1, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(70, 'HN244510604002', 'LHP_TXFIM0103_1', '2024-2025', 1, 6.60, 6.60, 6.60, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(71, 'HN244510604002', 'LHP_TXBAS123_2', '2024-2025', 2, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(72, 'HN244510604002', 'LHP_TXENG112_2', '2024-2025', 2, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(73, 'HN244510604002', 'LHP_TXFIM204_2', '2024-2025', 2, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:54'),
(74, 'HN244510604002', 'LHP_TXBAS0210_2', '2024-2025', 2, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(75, 'HN244510604002', 'LHP_TXFIM207_2', '2024-2025', 2, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:54'),
(76, 'HN244510604002', 'LHP_TXBAS215_3', '2024-2025', 3, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(77, 'HN244510604002', 'LHP_TXENG113_3', '2024-2025', 3, 5.20, 5.20, 5.20, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(78, 'HN244510604002', 'LHP_TXFIM205_3', '2024-2025', 3, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(79, 'HN244510604002', 'LHP_TXELE0205_3', '2024-2025', 3, 5.80, 5.80, 5.80, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(80, 'HN244510604002', 'LHP_TXBAS305_4', '2024-2025', 4, 5.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(81, 'HN244510604002', 'LHP_TXENG217_4', '2024-2025', 4, 5.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(82, 'HN244510604002', 'LHP_TXFIM330_4', '2024-2025', 4, 5.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(83, 'HN244510604002', 'LHP_TXFIM214_4', '2024-2025', 4, 4.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(84, 'HN244510604002', 'LHP_TXFIM0308_4', '2024-2025', 4, 4.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(85, 'HN241510604001', 'LHP_TXBT001_1', '2024-2025', 1, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(86, 'HN241510604001', 'LHP_TXBT002_1', '2024-2025', 1, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(87, 'HN241510604001', 'LHP_TXFIM204_1', '2024-2025', 1, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(88, 'HN241510604001', 'LHP_TXFIM206_1', '2024-2025', 1, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(89, 'HN241510604001', 'LHP_TXFIM208_2', '2024-2025', 2, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(90, 'HN241510604001', 'LHP_TXFIM214_2', '2024-2025', 2, 6.90, 6.90, 6.90, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(91, 'HN241510604001', 'LHP_TXFIM205_2', '2024-2025', 2, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(92, 'HN241510604001', 'LHP_TXFIM331_3', '2024-2025', 3, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(93, 'HN241510604001', 'LHP_TXFIM434_3', '2024-2025', 3, 5.80, 5.80, 5.80, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(94, 'HN241510604001', 'LHP_TXFIM319_3', '2024-2025', 3, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(95, 'HN241510604001', 'LHP_TXFIM352_3', '2024-2025', 3, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(96, 'HN241510604001', 'LHP_TXFIM334_4', '2024-2025', 4, 5.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(97, 'HN241510604001', 'LHP_TXFIM320_4', '2024-2025', 4, 6.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(98, 'HN241510604001', 'LHP_TXFIM353_4', '2024-2025', 4, 6.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(99, 'HN241510604001', 'LHP_TXFIM0388_4', '2024-2025', 4, 6.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(100, 'HN241510604001', 'LHP_TXFIM356_4', '2024-2025', 4, 6.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(101, 'HN242510604004', 'LHP_TXBT001_1', '2024-2025', 1, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(102, 'HN242510604004', 'LHP_TXBT002_1', '2024-2025', 1, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(103, 'HN242510604004', 'LHP_TXFIM353_2', '2024-2025', 2, 5.00, 5.00, 5.00, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(104, 'HN242510604004', 'LHP_TXFIM352_3', '2024-2025', 3, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(105, 'HN242510604004', 'LHP_TXFIM356_3', '2024-2025', 3, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(106, 'HN242510604004', 'LHP_TXFIM0545_4', '2024-2025', 4, 7.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(107, 'HN242510604004', 'LHP_TXFIM539_4', '2024-2025', 4, 5.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(108, 'HN242510604004', 'LHP_TXFIM0303_4', '2024-2025', 4, 5.40, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(109, 'HN242510604004', 'LHP_TXFIM0302_4', '2024-2025', 4, 6.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(110, 'HN234510604004', 'LHP_TXBT001_1', '2024-2025', 1, 5.60, 5.60, 5.60, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(111, 'HN234510604004', 'LHP_TXBT002_1', '2024-2025', 1, 5.60, 5.60, 5.60, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(112, 'HN234510604004', 'LHP_TXFIM0101_1', '2024-2025', 1, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(113, 'HN234510604004', 'LHP_TXFIM0102_1', '2024-2025', 1, 5.90, 5.90, 5.90, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(114, 'HN234510604004', 'LHP_TXFIM0103_1', '2024-2025', 1, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(115, 'HN234510604004', 'LHP_TXBAS123_2', '2024-2025', 2, 5.80, 5.80, 5.80, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(116, 'HN234510604004', 'LHP_TXENG112_2', '2024-2025', 2, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(117, 'HN234510604004', 'LHP_TXFIM204_2', '2024-2025', 2, 5.60, 5.60, 5.60, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(118, 'HN234510604004', 'LHP_TXBAS0210_2', '2024-2025', 2, 5.80, 5.80, 5.80, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(119, 'HN234510604004', 'LHP_TXFIM207_2', '2024-2025', 2, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(120, 'HN234510604004', 'LHP_TXBAS215_3', '2024-2025', 3, 6.90, 6.90, 6.90, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(121, 'HN234510604004', 'LHP_TXENG113_3', '2024-2025', 3, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(122, 'HN234510604004', 'LHP_TXFIM205_3', '2024-2025', 3, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(123, 'HN234510604004', 'LHP_TXELE0205_3', '2024-2025', 3, 5.00, 5.00, 5.00, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(124, 'HN234510604004', 'LHP_TXBAS305_4', '2024-2025', 4, 7.90, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(125, 'HN234510604004', 'LHP_TXENG217_4', '2024-2025', 4, 4.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(126, 'HN234510604004', 'LHP_TXFIM330_4', '2024-2025', 4, 3.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(127, 'HN234510604004', 'LHP_TXFIM214_4', '2024-2025', 4, 6.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(128, 'HN234510604004', 'LHP_TXFIM0308_4', '2024-2025', 4, 6.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(129, 'HN242510604003', 'LHP_TXBT001_1', '2024-2025', 1, 5.20, 5.20, 5.20, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(130, 'HN242510604003', 'LHP_TXBT002_1', '2024-2025', 1, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(131, 'HN242510604003', 'LHP_TXFIM214_1', '2024-2025', 1, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(132, 'HN242510604003', 'LHP_TXFIM0101_1', '2024-2025', 1, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(133, 'HN242510604003', 'LHP_TXFIM0102_1', '2024-2025', 1, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(134, 'HN242510604003', 'LHP_TXFIM0103_1', '2024-2025', 1, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(135, 'HN242510604003', 'LHP_TXFIM204_2', '2024-2025', 2, 5.10, 5.10, 5.10, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(136, 'HN242510604003', 'LHP_TXFIM331_2', '2024-2025', 2, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(137, 'HN242510604003', 'LHP_TXELE0205_2', '2024-2025', 2, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(138, 'HN242510604003', 'LHP_TXFIM206_2', '2024-2025', 2, 5.20, 5.20, 5.20, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(139, 'HN242510604003', 'LHP_TXFIM205_3', '2024-2025', 3, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(140, 'HN242510604003', 'LHP_TXFIM434_3', '2024-2025', 3, 5.10, 5.10, 5.10, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(141, 'HN242510604003', 'LHP_TXFIM319_3', '2024-2025', 3, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(142, 'HN242510604003', 'LHP_TXFIM0308_3', '2024-2025', 3, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(143, 'HN242510604003', 'LHP_TXFIM208_3', '2024-2025', 3, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(144, 'HN242510604003', 'LHP_TXFIM320_4', '2024-2025', 4, 6.10, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(145, 'HN242510604003', 'LHP_TXFIM353_4', '2024-2025', 4, 5.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(146, 'HN242510604003', 'LHP_TXFIM0388_4', '2024-2025', 4, 6.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(147, 'HN242510604003', 'LHP_TXFIM356_4', '2024-2025', 4, 5.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(148, 'HN231510604001', 'LHP_TXBT001_1', '2024-2025', 1, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(149, 'HN231510604001', 'LHP_TXBT002_1', '2024-2025', 1, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(150, 'HN231510604001', 'LHP_TXFIM331_1', '2024-2025', 1, 4.00, 5.00, 4.70, 'D', 1.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(151, 'HN231510604001', 'LHP_TXFIM206_1', '2024-2025', 1, 4.00, 5.00, 4.70, 'D', 1.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(152, 'HN231510604001', 'LHP_TXFIM434_2', '2024-2025', 2, 5.80, 5.80, 5.80, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(153, 'HN231510604001', 'LHP_TXFIM353_2', '2024-2025', 2, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(154, 'HN231510604001', 'LHP_TXFIM319_2', '2024-2025', 2, 5.80, 5.80, 5.80, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(155, 'HN231510604001', 'LHP_TXFIM208_2', '2024-2025', 2, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(156, 'HN231510604001', 'LHP_TXFIM0388_3', '2024-2025', 3, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(157, 'HN231510604001', 'LHP_TXFIM356_3', '2024-2025', 3, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(158, 'HN231510604001', 'LHP_TXFIM320_3', '2024-2025', 3, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(159, 'HN231510604001', 'LHP_TXFIM0545_4', '2024-2025', 4, 5.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(160, 'HN231510604001', 'LHP_TXFIM539_4', '2024-2025', 4, 6.50, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(161, 'HN231510604001', 'LHP_TXFIM0303_4', '2024-2025', 4, 6.40, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(162, 'HN231510604001', 'LHP_TXFIM0302_4', '2024-2025', 4, 6.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(163, 'HN234510604003', 'LHP_TXBT001_1', '2024-2025', 1, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(164, 'HN234510604003', 'LHP_TXBT002_1', '2024-2025', 1, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(165, 'HN234510604003', 'LHP_TXFIM0101_1', '2024-2025', 1, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(166, 'HN234510604003', 'LHP_TXFIM0102_1', '2024-2025', 1, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(167, 'HN234510604003', 'LHP_TXFIM0103_1', '2024-2025', 1, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(168, 'HN234510604003', 'LHP_TXBAS123_2', '2024-2025', 2, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(169, 'HN234510604003', 'LHP_TXENG112_2', '2024-2025', 2, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(170, 'HN234510604003', 'LHP_TXFIM204_2', '2024-2025', 2, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(171, 'HN234510604003', 'LHP_TXBAS0210_2', '2024-2025', 2, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(172, 'HN234510604003', 'LHP_TXFIM207_2', '2024-2025', 2, 5.40, 5.40, 5.40, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(173, 'HN234510604003', 'LHP_TXBAS215_3', '2024-2025', 3, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(174, 'HN234510604003', 'LHP_TXENG113_3', '2024-2025', 3, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(175, 'HN234510604003', 'LHP_TXFIM205_3', '2024-2025', 3, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(176, 'HN234510604003', 'LHP_TXELE0205_3', '2024-2025', 3, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(177, 'HN234510604003', 'LHP_TXBAS305_4', '2024-2025', 4, 5.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(178, 'HN234510604003', 'LHP_TXENG217_4', '2024-2025', 4, 5.10, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(179, 'HN234510604003', 'LHP_TXFIM330_4', '2024-2025', 4, 5.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(180, 'HN234510604003', 'LHP_TXFIM214_4', '2024-2025', 4, 5.40, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(181, 'HN234510604003', 'LHP_TXFIM0308_4', '2024-2025', 4, 6.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(182, 'HN242510604001', 'LHP_TXBT001_1', '2024-2025', 1, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(183, 'HN242510604001', 'LHP_TXBT002_1', '2024-2025', 1, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(184, 'HN242510604001', 'LHP_TXFIM204_1', '2024-2025', 1, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(185, 'HN242510604001', 'LHP_TXFIM206_1', '2024-2025', 1, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(186, 'HN242510604001', 'LHP_TXFIM208_2', '2024-2025', 2, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(187, 'HN242510604001', 'LHP_TXFIM214_2', '2024-2025', 2, 5.90, 5.90, 5.90, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(188, 'HN242510604001', 'LHP_TXFIM205_2', '2024-2025', 2, 5.40, 5.40, 5.40, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(189, 'HN242510604001', 'LHP_TXFIM331_3', '2024-2025', 3, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(190, 'HN242510604001', 'LHP_TXFIM434_3', '2024-2025', 3, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(191, 'HN242510604001', 'LHP_TXFIM319_3', '2024-2025', 3, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(192, 'HN242510604001', 'LHP_TXFIM352_3', '2024-2025', 3, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(193, 'HN242510604001', 'LHP_TXFIM334_4', '2024-2025', 4, 6.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(194, 'HN242510604001', 'LHP_TXFIM320_4', '2024-2025', 4, 3.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(195, 'HN242510604001', 'LHP_TXFIM353_4', '2024-2025', 4, 5.10, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(196, 'HN242510604001', 'LHP_TXFIM0388_4', '2024-2025', 4, 7.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(197, 'HN242510604001', 'LHP_TXFIM356_4', '2024-2025', 4, 3.40, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(198, 'SG234510604001', 'LHP_TXBT001_1', '2024-2025', 1, 5.00, 5.00, 5.00, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(199, 'SG234510604001', 'LHP_TXBT002_1', '2024-2025', 1, 5.90, 5.90, 5.90, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(200, 'SG234510604001', 'LHP_TXFIM0101_1', '2024-2025', 1, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(201, 'SG234510604001', 'LHP_TXFIM0102_1', '2024-2025', 1, 6.90, 6.90, 6.90, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(202, 'SG234510604001', 'LHP_TXFIM0103_1', '2024-2025', 1, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(203, 'SG234510604001', 'LHP_TXBAS123_2', '2024-2025', 2, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(204, 'SG234510604001', 'LHP_TXENG112_2', '2024-2025', 2, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(205, 'SG234510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(206, 'SG234510604001', 'LHP_TXBAS0210_2', '2024-2025', 2, 5.30, 5.30, 5.30, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(207, 'SG234510604001', 'LHP_TXFIM207_2', '2024-2025', 2, 5.30, 5.30, 5.30, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(208, 'SG234510604001', 'LHP_TXBAS215_3', '2024-2025', 3, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(209, 'SG234510604001', 'LHP_TXENG113_3', '2024-2025', 3, 5.30, 5.30, 5.30, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(210, 'SG234510604001', 'LHP_TXFIM205_3', '2024-2025', 3, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(211, 'SG234510604001', 'LHP_TXELE0205_3', '2024-2025', 3, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(212, 'SG234510604001', 'LHP_TXBAS305_4', '2024-2025', 4, 7.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(213, 'SG234510604001', 'LHP_TXENG217_4', '2024-2025', 4, 6.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(214, 'SG234510604001', 'LHP_TXFIM330_4', '2024-2025', 4, 4.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(215, 'SG234510604001', 'LHP_TXFIM214_4', '2024-2025', 4, 3.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(216, 'SG234510604001', 'LHP_TXFIM0308_4', '2024-2025', 4, 3.50, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(217, 'HN244510604004', 'LHP_TXBT001_1', '2024-2025', 1, 6.60, 6.60, 6.60, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(218, 'HN244510604004', 'LHP_TXBT002_1', '2024-2025', 1, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(219, 'HN244510604004', 'LHP_TXFIM0101_1', '2024-2025', 1, 6.60, 6.60, 6.60, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(220, 'HN244510604004', 'LHP_TXFIM0102_1', '2024-2025', 1, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(221, 'HN244510604004', 'LHP_TXFIM0103_1', '2024-2025', 1, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(222, 'HN244510604004', 'LHP_TXBAS123_2', '2024-2025', 2, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(223, 'HN244510604004', 'LHP_TXENG112_2', '2024-2025', 2, 5.90, 5.90, 5.90, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(224, 'HN244510604004', 'LHP_TXFIM204_2', '2024-2025', 2, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(225, 'HN244510604004', 'LHP_TXBAS0210_2', '2024-2025', 2, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(226, 'HN244510604004', 'LHP_TXFIM207_2', '2024-2025', 2, 5.30, 5.30, 5.30, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(227, 'HN244510604004', 'LHP_TXBAS215_3', '2024-2025', 3, 6.90, 6.90, 6.90, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(228, 'HN244510604004', 'LHP_TXENG113_3', '2024-2025', 3, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(229, 'HN244510604004', 'LHP_TXFIM205_3', '2024-2025', 3, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(230, 'HN244510604004', 'LHP_TXELE0205_3', '2024-2025', 3, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(231, 'HN244510604004', 'LHP_TXBAS305_4', '2024-2025', 4, 4.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(232, 'HN244510604004', 'LHP_TXENG217_4', '2024-2025', 4, 6.40, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(233, 'HN244510604004', 'LHP_TXFIM330_4', '2024-2025', 4, 4.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(234, 'HN244510604004', 'LHP_TXFIM214_4', '2024-2025', 4, 6.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(235, 'HN244510604004', 'LHP_TXFIM0308_4', '2024-2025', 4, 7.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(236, 'HN244510604001', 'LHP_TXBT001_1', '2024-2025', 1, 5.00, 5.00, 5.00, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(237, 'HN244510604001', 'LHP_TXBT002_1', '2024-2025', 1, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(238, 'HN244510604001', 'LHP_TXFIM0101_1', '2024-2025', 1, 5.60, 5.60, 5.60, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(239, 'HN244510604001', 'LHP_TXFIM0102_1', '2024-2025', 1, 6.30, 6.30, 6.30, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(240, 'HN244510604001', 'LHP_TXFIM0103_1', '2024-2025', 1, 5.90, 5.90, 5.90, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(241, 'HN244510604001', 'LHP_TXBAS123_2', '2024-2025', 2, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(242, 'HN244510604001', 'LHP_TXENG112_2', '2024-2025', 2, 5.90, 5.90, 5.90, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(243, 'HN244510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 5.10, 5.10, 5.10, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(244, 'HN244510604001', 'LHP_TXBAS0210_2', '2024-2025', 2, 5.90, 5.90, 5.90, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(245, 'HN244510604001', 'LHP_TXFIM207_2', '2024-2025', 2, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(246, 'HN244510604001', 'LHP_TXBAS215_3', '2024-2025', 3, 6.90, 6.90, 6.90, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(247, 'HN244510604001', 'LHP_TXENG113_3', '2024-2025', 3, 5.40, 5.40, 5.40, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(248, 'HN244510604001', 'LHP_TXFIM205_3', '2024-2025', 3, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(249, 'HN244510604001', 'LHP_TXELE0205_3', '2024-2025', 3, 5.90, 5.90, 5.90, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(250, 'HN244510604001', 'LHP_TXBAS305_4', '2024-2025', 4, 7.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(251, 'HN244510604001', 'LHP_TXENG217_4', '2024-2025', 4, 4.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(252, 'HN244510604001', 'LHP_TXFIM330_4', '2024-2025', 4, 7.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(253, 'HN244510604001', 'LHP_TXFIM214_4', '2024-2025', 4, 7.90, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(254, 'HN244510604001', 'LHP_TXFIM0308_4', '2024-2025', 4, 3.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(255, 'HN243510604002', 'LHP_TXBT001_1', '2024-2025', 1, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(256, 'HN243510604002', 'LHP_TXBT002_1', '2024-2025', 1, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(257, 'HN243510604002', 'LHP_TXFIM208_1', '2024-2025', 1, 5.60, 5.60, 5.60, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(258, 'HN243510604002', 'LHP_TXFIM214_2', '2024-2025', 2, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(259, 'HN243510604002', 'LHP_TXFIM222_2', '2024-2025', 2, 5.80, 5.80, 5.80, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(260, 'HN243510604002', 'LHP_TXFIM353_3', '2024-2025', 3, 5.30, 5.30, 5.30, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(261, 'HN243510604002', 'LHP_TXFIM356_3', '2024-2025', 3, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(262, 'HN243510604002', 'LHP_TXFIM0545_4', '2024-2025', 4, 4.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(263, 'HN243510604002', 'LHP_TXFIM539_4', '2024-2025', 4, 7.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(264, 'HN243510604002', 'LHP_TXFIM0303_4', '2024-2025', 4, 5.50, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(265, 'HN243510604002', 'LHP_TXFIM0302_4', '2024-2025', 4, 5.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(266, 'HN234510604002', 'LHP_TXBT001_1', '2024-2025', 1, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(267, 'HN234510604002', 'LHP_TXBT002_1', '2024-2025', 1, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(268, 'HN234510604002', 'LHP_TXFIM0101_1', '2024-2025', 1, 5.40, 5.40, 5.40, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(269, 'HN234510604002', 'LHP_TXFIM0102_1', '2024-2025', 1, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(270, 'HN234510604002', 'LHP_TXFIM0103_1', '2024-2025', 1, 5.80, 5.80, 5.80, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(271, 'HN234510604002', 'LHP_TXBAS123_2', '2024-2025', 2, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(272, 'HN234510604002', 'LHP_TXENG112_2', '2024-2025', 2, 5.40, 5.40, 5.40, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(273, 'HN234510604002', 'LHP_TXFIM204_2', '2024-2025', 2, 5.10, 5.10, 5.10, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(274, 'HN234510604002', 'LHP_TXBAS0210_2', '2024-2025', 2, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(275, 'HN234510604002', 'LHP_TXFIM207_2', '2024-2025', 2, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(276, 'HN234510604002', 'LHP_TXBAS215_3', '2024-2025', 3, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(277, 'HN234510604002', 'LHP_TXENG113_3', '2024-2025', 3, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(278, 'HN234510604002', 'LHP_TXFIM205_3', '2024-2025', 3, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(279, 'HN234510604002', 'LHP_TXELE0205_3', '2024-2025', 3, 6.80, 6.80, 6.80, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(280, 'HN234510604002', 'LHP_TXBAS305_4', '2024-2025', 4, 6.10, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(281, 'HN234510604002', 'LHP_TXENG217_4', '2024-2025', 4, 6.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(282, 'HN234510604002', 'LHP_TXFIM330_4', '2024-2025', 4, 5.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(283, 'HN234510604002', 'LHP_TXFIM214_4', '2024-2025', 4, 5.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(284, 'HN234510604002', 'LHP_TXFIM0308_4', '2024-2025', 4, 4.50, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(285, 'HN243510604003', 'LHP_TXBT001_1', '2024-2025', 1, 6.90, 6.90, 6.90, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(286, 'HN243510604003', 'LHP_TXBT002_1', '2024-2025', 1, 6.00, 6.00, 6.00, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(287, 'HN243510604003', 'LHP_TXFIM208_1', '2024-2025', 1, 6.20, 6.20, 6.20, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(288, 'HN243510604003', 'LHP_TXFIM214_2', '2024-2025', 2, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(289, 'HN243510604003', 'LHP_TXFIM222_2', '2024-2025', 2, 5.10, 5.10, 5.10, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(290, 'HN243510604003', 'LHP_TXFIM353_3', '2024-2025', 3, 5.30, 5.30, 5.30, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(291, 'HN243510604003', 'LHP_TXFIM356_3', '2024-2025', 3, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(292, 'HN243510604003', 'LHP_TXFIM0545_4', '2024-2025', 4, 7.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(293, 'HN243510604003', 'LHP_TXFIM539_4', '2024-2025', 4, 4.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(294, 'HN243510604003', 'LHP_TXFIM0303_4', '2024-2025', 4, 6.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(295, 'HN243510604003', 'LHP_TXFIM0302_4', '2024-2025', 4, 5.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(296, 'SG233510604001', 'LHP_TXBT001_1', '2024-2025', 1, 5.80, 5.80, 5.80, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(297, 'SG233510604001', 'LHP_TXBT002_1', '2024-2025', 1, 6.70, 6.70, 6.70, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(298, 'SG233510604001', 'LHP_TXFIM208_1', '2024-2025', 1, 5.00, 5.00, 5.00, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(299, 'SG233510604001', 'LHP_TXFIM214_2', '2024-2025', 2, 5.70, 5.70, 5.70, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(300, 'SG233510604001', 'LHP_TXFIM222_2', '2024-2025', 2, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(301, 'SG233510604001', 'LHP_TXFIM353_3', '2024-2025', 3, 6.60, 6.60, 6.60, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(302, 'SG233510604001', 'LHP_TXFIM356_3', '2024-2025', 3, 5.00, 5.00, 5.00, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(303, 'SG233510604001', 'LHP_TXFIM0545_4', '2024-2025', 4, 7.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(304, 'SG233510604001', 'LHP_TXFIM539_4', '2024-2025', 4, 3.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(305, 'SG233510604001', 'LHP_TXFIM0303_4', '2024-2025', 4, 7.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(306, 'SG233510604001', 'LHP_TXFIM0302_4', '2024-2025', 4, 6.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(307, 'HN243510604001', 'LHP_TXBT001_1', '2024-2025', 1, 5.30, 5.30, 5.30, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(308, 'HN243510604001', 'LHP_TXBT002_1', '2024-2025', 1, 6.50, 6.50, 6.50, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(309, 'HN243510604001', 'LHP_TXFIM208_1', '2024-2025', 1, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(310, 'HN243510604001', 'LHP_TXFIM214_2', '2024-2025', 2, 6.10, 6.10, 6.10, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(311, 'HN243510604001', 'LHP_TXFIM222_2', '2024-2025', 2, 6.40, 6.40, 6.40, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(312, 'HN243510604001', 'LHP_TXFIM353_3', '2024-2025', 3, 5.50, 5.50, 5.50, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(313, 'HN243510604001', 'LHP_TXFIM356_3', '2024-2025', 3, 5.60, 5.60, 5.60, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(314, 'HN243510604001', 'LHP_TXFIM0545_4', '2024-2025', 4, 3.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(315, 'HN243510604001', 'LHP_TXFIM539_4', '2024-2025', 4, 6.40, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(316, 'HN243510604001', 'LHP_TXFIM0303_4', '2024-2025', 4, 7.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(317, 'HN243510604001', 'LHP_TXFIM0302_4', '2024-2025', 4, 6.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(318, 'HN232510604002', 'LHP_TXBT001_1', '2024-2025', 1, 0.10, 4.00, 2.83, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(319, 'HN232510604002', 'LHP_TXBT002_1', '2024-2025', 1, 0.20, 6.80, 4.82, 'D', 1.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(320, 'HN232510604002', 'LHP_TXFIM204_1', '2024-2025', 1, 6.80, 4.60, 5.26, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(321, 'HN232510604002', 'LHP_TXFIM214_1', '2024-2025', 1, 2.40, 9.70, 7.51, 'B', 3.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(322, 'HN232510604002', 'LHP_TXELE0205_2', '2024-2025', 2, 1.70, 8.20, 6.25, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(323, 'HN232510604002', 'LHP_TXFIM205_2', '2024-2025', 2, 1.50, 3.60, 2.97, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(324, 'HN232510604002', 'LHP_TXFIM205_3', '2024-2025', 3, 5.20, 8.20, 7.30, 'B', 3.00, 2, 'Đạt', '2026-03-20 19:02:55'),
(325, 'HN232510604002', 'LHP_TXFIM353_3', '2024-2025', 3, 9.00, 7.60, 8.02, 'B+', 3.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(326, 'HN232510604002', 'LHP_TXFIM356_3', '2024-2025', 3, 2.10, 3.40, 3.01, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(327, 'HN232510604002', 'LHP_TXFIM0545_4', '2024-2025', 4, 6.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(328, 'HN232510604002', 'LHP_TXFIM539_4', '2024-2025', 4, 3.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(329, 'HN232510604002', 'LHP_TXFIM0303_4', '2024-2025', 4, 3.50, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(330, 'HN232510604002', 'LHP_TXFIM0302_4', '2024-2025', 4, 4.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(331, 'HN232510604003', 'LHP_TXBT001_1', '2024-2025', 1, 9.40, 9.60, 9.54, 'A', 4.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(332, 'HN232510604003', 'LHP_TXBT002_1', '2024-2025', 1, 0.80, 5.80, 4.30, 'D', 1.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(333, 'HN232510604003', 'LHP_TXFIM353_2', '2024-2025', 2, 1.10, 7.10, 5.30, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(334, 'HN232510604003', 'LHP_TXFIM352_3', '2024-2025', 3, 5.60, 2.60, 3.50, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(335, 'HN232510604003', 'LHP_TXFIM356_3', '2024-2025', 3, 3.80, 6.90, 5.97, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(336, 'HN232510604003', 'LHP_TXFIM0545_4', '2024-2025', 4, 6.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(337, 'HN232510604003', 'LHP_TXFIM539_4', '2024-2025', 4, 4.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(338, 'HN232510604003', 'LHP_TXFIM0303_4', '2024-2025', 4, 7.40, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(339, 'HN232510604003', 'LHP_TXFIM0302_4', '2024-2025', 4, 3.40, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(340, 'HN234510604001', 'LHP_TXBT001_1', '2024-2025', 1, 1.60, 5.50, 4.33, 'D', 1.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(341, 'HN234510604001', 'LHP_TXBT002_1', '2024-2025', 1, 2.40, 2.50, 2.47, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(342, 'HN234510604001', 'LHP_TXFIM205_3', '2024-2025', 2, 7.60, 8.50, 8.23, 'B+', 3.50, 2, 'Đạt', '2026-03-20 19:02:55'),
(343, 'HN234510604001', 'LHP_TXFIM0101_1', '2024-2025', 1, 3.90, 5.60, 5.09, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(344, 'HN234510604001', 'LHP_TXFIM0102_1', '2024-2025', 1, 9.60, 6.10, 7.15, 'B', 3.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(345, 'HN234510604001', 'LHP_TXFIM0103_1', '2024-2025', 1, 2.60, 5.50, 4.63, 'D', 1.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(346, 'HN234510604001', 'LHP_TXBAS123_2', '2024-2025', 2, 8.20, 3.70, 5.05, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(347, 'HN234510604001', 'LHP_TXENG112_2', '2024-2025', 2, 4.90, 2.30, 3.08, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(348, 'HN234510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 3.60, 4.80, 4.44, 'D', 1.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(349, 'HN234510604001', 'LHP_TXBAS0210_2', '2024-2025', 2, 4.20, 8.80, 7.42, 'B', 3.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(350, 'HN234510604001', 'LHP_TXFIM207_2', '2024-2025', 2, 3.00, 7.70, 6.29, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(351, 'HN234510604001', 'LHP_TXBAS215_3', '2024-2025', 3, 9.80, 5.50, 6.79, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(352, 'HN234510604001', 'LHP_TXELE0205_3', '2024-2025', 3, 5.30, 6.80, 6.35, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(353, 'HN234510604001', 'LHP_TXBAS305_4', '2024-2025', 4, 4.30, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(354, 'HN234510604001', 'LHP_TXFIM330_4', '2024-2025', 4, 5.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(355, 'HN234510604001', 'LHP_TXFIM214_4', '2024-2025', 4, 3.10, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(356, 'HN234510604001', 'LHP_TXFIM0308_4', '2024-2025', 4, 4.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(357, 'HN241510604003', 'LHP_TXBT001_1', '2024-2025', 1, 2.50, 6.90, 5.58, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(358, 'HN241510604003', 'LHP_TXBT002_1', '2024-2025', 1, 2.40, 0.10, 0.79, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(359, 'HN241510604003', 'LHP_TXFIM205_3', '2024-2025', 2, 4.50, 6.70, 6.04, 'C', 2.00, 2, 'Đạt', '2026-03-20 19:02:55'),
(360, 'HN241510604003', 'LHP_TXFIM204_1', '2024-2025', 1, 2.60, 0.20, 0.92, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(361, 'HN241510604003', 'LHP_TXFIM204_2', '2024-2025', 2, 6.90, 7.30, 7.18, 'B', 3.00, 2, 'Đạt', '2026-03-20 19:02:55'),
(362, 'HN241510604003', 'LHP_TXFIM206_1', '2024-2025', 1, 10.00, 6.80, 7.76, 'B', 3.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(363, 'HN241510604003', 'LHP_TXFIM208_2', '2024-2025', 2, 0.90, 7.70, 5.66, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(364, 'HN241510604003', 'LHP_TXFIM216_2', '2024-2025', 2, 2.40, 0.00, 0.72, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(365, 'HN241510604003', 'LHP_TXFIM216_3', '2024-2025', 3, 4.50, 7.10, 6.32, 'C', 2.00, 2, 'Đạt', '2026-03-20 19:02:55'),
(366, 'HN241510604003', 'LHP_TXFIM214_2', '2024-2025', 2, 3.50, 3.10, 3.22, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(367, 'HN241510604003', 'LHP_TXFIM331_3', '2024-2025', 3, 8.50, 0.70, 3.04, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(368, 'HN241510604003', 'LHP_TXFIM434_3', '2024-2025', 3, 6.10, 3.90, 4.56, 'D', 1.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(369, 'HN241510604003', 'LHP_TXFIM319_3', '2024-2025', 3, 0.80, 2.60, 2.06, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(370, 'HN241510604003', 'LHP_TXFIM352_3', '2024-2025', 3, 6.00, 0.90, 2.43, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(371, 'HN241510604003', 'LHP_TXFIM334_4', '2024-2025', 4, 5.00, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(372, 'HN241510604003', 'LHP_TXFIM353_4', '2024-2025', 4, 3.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(373, 'HN241510604003', 'LHP_TXFIM0388_4', '2024-2025', 4, 7.10, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(374, 'HN241510604003', 'LHP_TXFIM356_4', '2024-2025', 4, 6.40, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(375, 'SG242510604001', 'LHP_TXBT001_1', '2024-2025', 1, 1.60, 1.70, 1.67, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(376, 'SG242510604001', 'LHP_TXFIM216_3', '2024-2025', 2, 6.20, 8.30, 7.67, 'B', 3.00, 2, 'Đạt', '2026-03-20 19:02:55'),
(377, 'SG242510604001', 'LHP_TXBT002_1', '2024-2025', 1, 8.10, 9.50, 9.08, 'A', 4.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(378, 'SG242510604001', 'LHP_TXFIM204_1', '2024-2025', 1, 0.30, 4.40, 3.17, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(379, 'SG242510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 7.50, 7.20, 7.29, 'B', 3.00, 2, 'Đạt', '2026-03-20 19:02:55'),
(380, 'SG242510604001', 'LHP_TXFIM214_1', '2024-2025', 1, 4.80, 9.00, 7.74, 'B', 3.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(381, 'SG242510604001', 'LHP_TXELE0205_2', '2024-2025', 2, 1.20, 4.80, 3.72, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(382, 'SG242510604001', 'LHP_TXELE0205_3', '2024-2025', 3, 6.10, 8.40, 7.71, 'B', 3.00, 2, 'Đạt', '2026-03-20 19:02:55'),
(383, 'SG242510604001', 'LHP_TXFIM205_2', '2024-2025', 2, 2.40, 7.90, 6.25, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(384, 'SG242510604001', 'LHP_TXFIM353_3', '2024-2025', 3, 9.90, 3.10, 5.14, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(385, 'SG242510604001', 'LHP_TXFIM356_3', '2024-2025', 3, 5.30, 7.10, 6.56, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(386, 'SG242510604001', 'LHP_TXFIM0545_4', '2024-2025', 4, 4.80, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(387, 'SG242510604001', 'LHP_TXFIM539_4', '2024-2025', 4, 3.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(388, 'SG242510604001', 'LHP_TXFIM0303_4', '2024-2025', 4, 3.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(389, 'SG242510604001', 'LHP_TXFIM0302_4', '2024-2025', 4, 6.70, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(390, 'SG244510604001', 'LHP_TXBT001_1', '2024-2025', 1, 7.40, 6.30, 6.63, 'C+', 2.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(391, 'SG244510604001', 'LHP_TXBT002_1', '2024-2025', 1, 5.50, 5.00, 5.15, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(392, 'SG244510604001', 'LHP_TXFIM0101_1', '2024-2025', 1, 3.20, 10.00, 7.96, 'B', 3.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(393, 'SG244510604001', 'LHP_TXFIM0102_1', '2024-2025', 1, 0.50, 0.30, 0.36, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(394, 'SG244510604001', 'LHP_TXELE0205_3', '2024-2025', 2, 5.00, 8.60, 7.52, 'B', 3.00, 2, 'Đạt', '2026-03-20 19:02:55'),
(395, 'SG244510604001', 'LHP_TXFIM0103_1', '2024-2025', 1, 2.10, 0.80, 1.19, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(396, 'SG244510604001', 'LHP_TXBAS123_2', '2024-2025', 2, 8.50, 4.70, 5.84, 'C', 2.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(397, 'SG244510604001', 'LHP_TXENG112_2', '2024-2025', 2, 2.30, 9.90, 7.62, 'B', 3.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(398, 'SG244510604001', 'LHP_TXFIM204_2', '2024-2025', 2, 9.30, 3.50, 5.24, 'D+', 1.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(399, 'SG244510604001', 'LHP_TXBAS0210_2', '2024-2025', 2, 3.40, 3.10, 3.19, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(400, 'SG244510604001', 'LHP_TXFIM207_2', '2024-2025', 2, 1.40, 4.30, 3.43, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(401, 'SG244510604001', 'LHP_TXBAS215_3', '2024-2025', 3, 3.60, 2.90, 3.11, 'F', 0.00, 1, 'Trượt', '2026-03-20 19:02:55'),
(402, 'SG244510604001', 'LHP_TXENG113_3', '2024-2025', 3, 6.30, 8.80, 8.05, 'B+', 3.50, 1, 'Đạt', '2026-03-20 19:02:55'),
(403, 'SG244510604001', 'LHP_TXFIM205_3', '2024-2025', 3, 6.90, 2.80, 4.03, 'D', 1.00, 1, 'Đạt', '2026-03-20 19:02:55'),
(404, 'SG244510604001', 'LHP_TXENG217_4', '2024-2025', 4, 7.90, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(405, 'SG244510604001', 'LHP_TXFIM214_4', '2024-2025', 4, 5.20, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55'),
(406, 'SG244510604001', 'LHP_TXFIM0308_4', '2024-2025', 4, 4.60, NULL, NULL, 'F', 0.00, 1, 'Đang học', '2026-03-20 19:02:55');

--
-- Bẫy `ket_qua_hoc_tap`
--
DELIMITER $$
CREATE TRIGGER `trg_cap_nhat_gpa_insert` AFTER INSERT ON `ket_qua_hoc_tap` FOR EACH ROW BEGIN
    IF NEW.diem_cuoi IS NOT NULL THEN
        INSERT INTO gpa_sinh_vien (
            ma_sv, nam_hoc, hoc_ky,
            gpa_hoc_ky, gpa_tich_luy,
            tong_tin_chi_dat, tong_tin_chi_dang_ky,
            ngay_cap_nhat
        )
        SELECT
            hk.ma_sv,
            hk.nam_hoc,
            hk.hoc_ky,
            hk.gpa_hoc_ky,
            tl.gpa_tich_luy,
            tl.tong_tin_chi_dat,
            hk.tong_tin_chi_dang_ky,
            NOW()
        FROM (
            SELECT
                NEW.ma_sv AS ma_sv,
                NEW.nam_hoc AS nam_hoc,
                NEW.hoc_ky AS hoc_ky,
                ROUND(
                    SUM(mh.so_tin_chi * d.diem_so_max) /
                    NULLIF(SUM(mh.so_tin_chi), 0), 2
                ) AS gpa_hoc_ky,
                SUM(mh.so_tin_chi) AS tong_tin_chi_dang_ky
            FROM (
                SELECT
                    kq.ma_sv,
                    kq.nam_hoc,
                    kq.hoc_ky,
                    lhp.ma_mon,
                    MAX(kq.diem_so) AS diem_so_max
                FROM ket_qua_hoc_tap kq
                JOIN lop_hoc_phan lhp ON kq.ma_lop_hp = lhp.ma_lop_hp
                WHERE kq.diem_cuoi IS NOT NULL
                  AND kq.ma_sv = NEW.ma_sv
                  AND kq.nam_hoc = NEW.nam_hoc
                  AND kq.hoc_ky = NEW.hoc_ky
                GROUP BY kq.ma_sv, kq.nam_hoc, kq.hoc_ky, lhp.ma_mon
            ) d
            JOIN mon_hoc mh ON d.ma_mon = mh.ma_mon
        ) hk
        JOIN (
            SELECT
                NEW.ma_sv AS ma_sv,
                ROUND(
                    SUM(mh.so_tin_chi * d.diem_so_max) /
                    NULLIF(SUM(mh.so_tin_chi), 0), 2
                ) AS gpa_tich_luy,
                SUM(CASE WHEN d.diem_so_max >= 1.0 THEN mh.so_tin_chi ELSE 0 END) AS tong_tin_chi_dat
            FROM (
                SELECT
                    kq.ma_sv,
                    lhp.ma_mon,
                    MAX(kq.diem_so) AS diem_so_max
                FROM ket_qua_hoc_tap kq
                JOIN lop_hoc_phan lhp ON kq.ma_lop_hp = lhp.ma_lop_hp
                WHERE kq.diem_cuoi IS NOT NULL
                  AND kq.ma_sv = NEW.ma_sv
                GROUP BY kq.ma_sv, lhp.ma_mon
            ) d
            JOIN mon_hoc mh ON d.ma_mon = mh.ma_mon
        ) tl ON hk.ma_sv = tl.ma_sv
        ON DUPLICATE KEY UPDATE
            gpa_hoc_ky           = VALUES(gpa_hoc_ky),
            gpa_tich_luy         = VALUES(gpa_tich_luy),
            tong_tin_chi_dat     = VALUES(tong_tin_chi_dat),
            tong_tin_chi_dang_ky = VALUES(tong_tin_chi_dang_ky),
            ngay_cap_nhat        = NOW();
    END IF;
END
$$
DELIMITER ;
DELIMITER $$
CREATE TRIGGER `trg_cap_nhat_gpa_update` AFTER UPDATE ON `ket_qua_hoc_tap` FOR EACH ROW BEGIN
    IF NEW.diem_cuoi IS NOT NULL THEN
        INSERT INTO gpa_sinh_vien (
            ma_sv, nam_hoc, hoc_ky,
            gpa_hoc_ky, gpa_tich_luy,
            tong_tin_chi_dat, tong_tin_chi_dang_ky,
            ngay_cap_nhat
        )
        SELECT
            hk.ma_sv,
            hk.nam_hoc,
            hk.hoc_ky,
            hk.gpa_hoc_ky,
            tl.gpa_tich_luy,
            tl.tong_tin_chi_dat,
            hk.tong_tin_chi_dang_ky,
            NOW()
        FROM (
            SELECT
                NEW.ma_sv AS ma_sv,
                NEW.nam_hoc AS nam_hoc,
                NEW.hoc_ky AS hoc_ky,
                ROUND(
                    SUM(mh.so_tin_chi * d.diem_so_max) /
                    NULLIF(SUM(mh.so_tin_chi), 0), 2
                ) AS gpa_hoc_ky,
                SUM(mh.so_tin_chi) AS tong_tin_chi_dang_ky
            FROM (
                SELECT
                    kq.ma_sv,
                    kq.nam_hoc,
                    kq.hoc_ky,
                    lhp.ma_mon,
                    MAX(kq.diem_so) AS diem_so_max
                FROM ket_qua_hoc_tap kq
                JOIN lop_hoc_phan lhp ON kq.ma_lop_hp = lhp.ma_lop_hp
                WHERE kq.diem_cuoi IS NOT NULL
                  AND kq.ma_sv = NEW.ma_sv
                  AND kq.nam_hoc = NEW.nam_hoc
                  AND kq.hoc_ky = NEW.hoc_ky
                GROUP BY kq.ma_sv, kq.nam_hoc, kq.hoc_ky, lhp.ma_mon
            ) d
            JOIN mon_hoc mh ON d.ma_mon = mh.ma_mon
        ) hk
        JOIN (
            SELECT
                NEW.ma_sv AS ma_sv,
                ROUND(
                    SUM(mh.so_tin_chi * d.diem_so_max) /
                    NULLIF(SUM(mh.so_tin_chi), 0), 2
                ) AS gpa_tich_luy,
                SUM(CASE WHEN d.diem_so_max >= 1.0 THEN mh.so_tin_chi ELSE 0 END) AS tong_tin_chi_dat
            FROM (
                SELECT
                    kq.ma_sv,
                    lhp.ma_mon,
                    MAX(kq.diem_so) AS diem_so_max
                FROM ket_qua_hoc_tap kq
                JOIN lop_hoc_phan lhp ON kq.ma_lop_hp = lhp.ma_lop_hp
                WHERE kq.diem_cuoi IS NOT NULL
                  AND kq.ma_sv = NEW.ma_sv
                GROUP BY kq.ma_sv, lhp.ma_mon
            ) d
            JOIN mon_hoc mh ON d.ma_mon = mh.ma_mon
        ) tl ON hk.ma_sv = tl.ma_sv
        ON DUPLICATE KEY UPDATE
            gpa_hoc_ky           = VALUES(gpa_hoc_ky),
            gpa_tich_luy         = VALUES(gpa_tich_luy),
            tong_tin_chi_dat     = VALUES(tong_tin_chi_dat),
            tong_tin_chi_dang_ky = VALUES(tong_tin_chi_dang_ky),
            ngay_cap_nhat        = NOW();
    END IF;
END
$$
DELIMITER ;
DELIMITER $$
CREATE TRIGGER `trg_tinh_diem_cuoi_insert` BEFORE INSERT ON `ket_qua_hoc_tap` FOR EACH ROW BEGIN
    DECLARE v_ty_le_tp  INT;
    DECLARE v_ty_le_thi INT;
    DECLARE v_diem_final DECIMAL(4,2);

    SELECT ty_le_diem_thanh_phan, ty_le_diem_thi
    INTO v_ty_le_tp, v_ty_le_thi
    FROM lop_hoc_phan lhp
    JOIN mon_hoc mh ON lhp.ma_mon = mh.ma_mon
    WHERE lhp.ma_lop_hp = NEW.ma_lop_hp;

    -- Tính điểm cuối nếu có cả điểm TP và điểm thi
    IF NEW.diem_thanh_phan IS NOT NULL AND NEW.diem_thi IS NOT NULL THEN
        SET NEW.diem_cuoi = ROUND(
            (NEW.diem_thanh_phan * v_ty_le_tp / 100.0) +
            (NEW.diem_thi * v_ty_le_thi / 100.0), 2);
    END IF;

    -- Xác định điểm cuối dùng để tính chữ/số/trạng thái
    SET v_diem_final = IFNULL(NEW.diem_cuoi,
        CASE
            WHEN NEW.diem_thanh_phan IS NOT NULL AND NEW.diem_thi IS NOT NULL
                THEN (NEW.diem_thanh_phan * v_ty_le_tp / 100.0 +
                      NEW.diem_thi * v_ty_le_thi / 100.0)
            ELSE NULL
        END
    );

    -- Tính điểm chữ
    SET NEW.diem_chu = CASE
        WHEN v_diem_final >= 8.5 THEN 'A'
        WHEN v_diem_final >= 8.0 THEN 'B+'
        WHEN v_diem_final >= 7.0 THEN 'B'
        WHEN v_diem_final >= 6.5 THEN 'C+'
        WHEN v_diem_final >= 5.5 THEN 'C'
        WHEN v_diem_final >= 5.0 THEN 'D+'
        WHEN v_diem_final >= 4.0 THEN 'D'
        WHEN v_diem_final IS NOT NULL THEN 'F'
        ELSE NEW.diem_chu
    END;

    -- Tính điểm số thang 4.0
    SET NEW.diem_so = CASE
        WHEN v_diem_final >= 8.5 THEN 4.0
        WHEN v_diem_final >= 8.0 THEN 3.5
        WHEN v_diem_final >= 7.0 THEN 3.0
        WHEN v_diem_final >= 6.5 THEN 2.5
        WHEN v_diem_final >= 5.5 THEN 2.0
        WHEN v_diem_final >= 5.0 THEN 1.5
        WHEN v_diem_final >= 4.0 THEN 1.0
        WHEN v_diem_final IS NOT NULL THEN 0.0
        ELSE NEW.diem_so
    END;

    -- Tính trạng thái
    SET NEW.trang_thai = CASE
        WHEN NEW.diem_cuoi IS NULL
             AND (NEW.diem_thanh_phan IS NULL OR NEW.diem_thi IS NULL)
            THEN 'Đang học'
        WHEN v_diem_final >= 4.0 THEN 'Đạt'
        WHEN v_diem_final IS NOT NULL THEN 'Trượt'
        ELSE NEW.trang_thai
    END;

    SET NEW.ngay_cap_nhat = NOW();
END
$$
DELIMITER ;
DELIMITER $$
CREATE TRIGGER `trg_tinh_diem_cuoi_update` BEFORE UPDATE ON `ket_qua_hoc_tap` FOR EACH ROW BEGIN
    DECLARE v_ty_le_tp  INT;
    DECLARE v_ty_le_thi INT;
    DECLARE v_diem_final DECIMAL(4,2);

    SELECT ty_le_diem_thanh_phan, ty_le_diem_thi
    INTO v_ty_le_tp, v_ty_le_thi
    FROM lop_hoc_phan lhp
    JOIN mon_hoc mh ON lhp.ma_mon = mh.ma_mon
    WHERE lhp.ma_lop_hp = NEW.ma_lop_hp;

    -- Tính điểm cuối nếu có cả điểm TP và điểm thi
    IF NEW.diem_thanh_phan IS NOT NULL AND NEW.diem_thi IS NOT NULL THEN
        SET NEW.diem_cuoi = ROUND(
            (NEW.diem_thanh_phan * v_ty_le_tp / 100.0) +
            (NEW.diem_thi * v_ty_le_thi / 100.0), 2);
    END IF;

    -- Xác định điểm cuối dùng để tính chữ/số/trạng thái
    SET v_diem_final = IFNULL(NEW.diem_cuoi,
        CASE
            WHEN NEW.diem_thanh_phan IS NOT NULL AND NEW.diem_thi IS NOT NULL
                THEN (NEW.diem_thanh_phan * v_ty_le_tp / 100.0 +
                      NEW.diem_thi * v_ty_le_thi / 100.0)
            ELSE NULL
        END
    );

    -- Tính điểm chữ
    SET NEW.diem_chu = CASE
        WHEN v_diem_final >= 8.5 THEN 'A'
        WHEN v_diem_final >= 8.0 THEN 'B+'
        WHEN v_diem_final >= 7.0 THEN 'B'
        WHEN v_diem_final >= 6.5 THEN 'C+'
        WHEN v_diem_final >= 5.5 THEN 'C'
        WHEN v_diem_final >= 5.0 THEN 'D+'
        WHEN v_diem_final >= 4.0 THEN 'D'
        WHEN v_diem_final IS NOT NULL THEN 'F'
        ELSE NEW.diem_chu
    END;

    -- Tính điểm số thang 4.0
    SET NEW.diem_so = CASE
        WHEN v_diem_final >= 8.5 THEN 4.0
        WHEN v_diem_final >= 8.0 THEN 3.5
        WHEN v_diem_final >= 7.0 THEN 3.0
        WHEN v_diem_final >= 6.5 THEN 2.5
        WHEN v_diem_final >= 5.5 THEN 2.0
        WHEN v_diem_final >= 5.0 THEN 1.5
        WHEN v_diem_final >= 4.0 THEN 1.0
        WHEN v_diem_final IS NOT NULL THEN 0.0
        ELSE NEW.diem_so
    END;

    -- Tính trạng thái
    SET NEW.trang_thai = CASE
        WHEN NEW.diem_cuoi IS NULL
             AND (NEW.diem_thanh_phan IS NULL OR NEW.diem_thi IS NULL)
            THEN 'Đang học'
        WHEN v_diem_final >= 4.0 THEN 'Đạt'
        WHEN v_diem_final IS NOT NULL THEN 'Trượt'
        ELSE NEW.trang_thai
    END;

    SET NEW.ngay_cap_nhat = NOW();
END
$$
DELIMITER ;

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `lop_hoc_phan`
--

CREATE TABLE `lop_hoc_phan` (
  `ma_lop_hp` varchar(20) NOT NULL,
  `ma_mon` varchar(20) NOT NULL,
  `ten_lop_hp` varchar(200) NOT NULL,
  `nam_hoc` varchar(20) DEFAULT NULL,
  `hoc_ky_thuc_te` int(11) DEFAULT NULL,
  `hoc_ky_chuan` int(11) DEFAULT NULL,
  `trang_thai` varchar(20) DEFAULT 'Mở',
  `giang_vien` varchar(100) DEFAULT NULL,
  `so_luong` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `lop_hoc_phan`
--

INSERT INTO `lop_hoc_phan` (`ma_lop_hp`, `ma_mon`, `ten_lop_hp`, `nam_hoc`, `hoc_ky_thuc_te`, `hoc_ky_chuan`, `trang_thai`, `giang_vien`, `so_luong`) VALUES
('104043', 'TXFIM488', 'KLTN chuyên ngành KT DNCN', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('105610', 'TXFIM0102', 'Định hưng nghề nghiệp ngành Quản lý công nghiệp', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('109173', 'TXFIM0318', 'Kiểm toán nội bộ', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('110754', 'TXFIM320', 'Kế toán tài chính 2', '2024-2025', 4, 2, 'OPEN', NULL, NULL),
('111197', 'TXFIM488', 'KLTN chuyên ngành KT DNCN', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('113042', 'TXFIM334', 'Tài chính doanh nghiệp ', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('113610', 'TXFIM431', 'Kế toán quản trị 1', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('115503', 'TXFIM485', 'Đề án kế toán tài chính', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('116173', 'TXFIM0388', 'TTCS ngành (Chuyên ngành Kế toán DNCN)', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('118273', 'TXFIM222', 'Tin học trong Kinh tế công nghiệp', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('12152', 'TXFIM357', 'Kế toán thương mại dịch vụ', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('122590', 'TXFIM213', 'Nguyên lý thống kê', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('122591', 'TXFIM434', 'Kiểm toán căn bản', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('124344', 'TXFIM0303', 'Kế toán hành chính sự nghiệp', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('127312', 'TXFIM204', 'Kinh tế học vi mô', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('128060', 'TXELE0205', 'Kỹ thuật điện đại cương', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('128102', 'TXFIM431', 'Kế toán quản trị 1', '2024-2025', 5, 3, 'OPEN', NULL, NULL),
('128664', 'TXFIM353', 'Kế toán thuế', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('130967', 'TXFIM432', 'Kế toán xây dựng cơ bản', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('131833', 'TXFIM213', 'Nguyên lý thống kê', '2024-2025', 6, 3, 'OPEN', NULL, NULL),
('131917', 'TXENG217', 'Tiếng Anh 3', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('132007', 'TXFIM208', 'Quản trị học', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('133834', 'TXBT002', 'Phát triển kỹ năng cá nhân', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('134884', 'TXFIM354', 'Kiểm toán tài chính', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('139402', 'TXELE0205', 'Kỹ thuật điện đại cương', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('140207', 'TXBT002', 'Phát triển kỹ năng cá nhân', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('1411', 'TXFIM319', 'Kế toán tài chính 1', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('142231', 'TXFIM434', 'Kiểm toán căn bản', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('144228', 'TXFIM356', 'Kế toán quốc tế', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('148393', 'TXBT001', 'Nhập môn Internet và E-learning', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('149377', 'TXFIM214', 'Toán kinh tế', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('15039', 'TXFIM0303', 'Kế toán hành chính sự nghiệp', '2024-2025', 8, 4, 'OPEN', NULL, NULL),
('152337', 'TXFIM216', 'Lý thuyết tài chính tiền tệ', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('152460', 'TXFIM0302', 'Kế toán ngân sách', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('157977', 'TXFIM484', 'Kế toán máy', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('160587', 'TXFIM205', 'Kinh tế học vĩ mô', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('168908', 'TXFIM434', 'Kiểm toán căn bản', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('172613', 'TXFIM204', 'Kinh tế học vi mô', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('177049', 'TXFIM539', 'Đề án kế toán thuế', '2024-2025', 6, 4, 'OPEN', NULL, NULL),
('177475', 'TXFIM205', 'Kinh tế học vĩ mô', '2024-2025', 3, 1, 'OPEN', NULL, NULL),
('179526', 'TXFIM0302', 'Kế toán ngân sách', '2024-2025', 6, 4, 'OPEN', NULL, NULL),
('180760', 'TXFIM354', 'Kiểm toán tài chính', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('182274', 'TXFIM352', 'Nghiệp vụ ngân hàng thương mại', '2024-2025', 7, 3, 'OPEN', NULL, NULL),
('182352', 'TXFIM354', 'Kiểm toán tài chính', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('185658', 'TXFIM539', 'Đề án kế toán thuế', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('195490', 'TXFIM484', 'Kế toán máy', '2024-2025', 7, 5, 'OPEN', NULL, NULL),
('197638', 'TXFIM353', 'Kế toán thuế', '2024-2025', 4, 2, 'OPEN', NULL, NULL),
('198281', 'TXBT001', 'Nhập môn Internet và E-learning', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('200585', 'TXFIM617', 'Kế toán môi trường', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('210343', 'TXFIM334', 'Tài chính doanh nghiệp ', '2024-2025', 9, 5, 'OPEN', NULL, NULL),
('216491', 'TXFIM0302', 'Kế toán ngân sách', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('220109', 'TXFIM538', 'Kinh tế lượng', '2024-2025', 7, 2, 'OPEN', NULL, NULL),
('224637', 'TXFIM487', 'TTTN chuyên ngành Kế toán DNCN', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('225853', 'TXFIM331', 'Marketing căn bản', '2024-2025', 1, 2, 'OPEN', NULL, NULL),
('234159', 'TXFIM0545', 'Tổ chức công tác kế toán', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('237624', 'TXFIM616', 'Kế toán ngân hàng thương mại', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('238801', 'TXFIM0302', 'Kế toán ngân sách', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('241709', 'TXELE0205', 'Kỹ thuật điện đại cương', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('253953', 'TXFIM206', 'Nguyên lý kế toán', '2024-2025', 5, 2, 'OPEN', NULL, NULL),
('254516', 'TXFIM331', 'Marketing căn bản', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('255082', 'TXFIM357', 'Kế toán thương mại dịch vụ', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('255859', 'TXFIM0302', 'Kế toán ngân sách', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('259571', 'TXBT001', 'Nhập môn Internet và E-learning', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('263145', 'TXFIM0103', 'ĐHNN ngành KTC', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('268210', 'TXFIM206', 'Nguyên lý kế toán', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('27122', 'TXFIM356', 'Kế toán quốc tế', '2024-2025', 4, 3, 'OPEN', NULL, NULL),
('271954', 'TXFIM538', 'Kinh tế lượng', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('27236', 'TXFIM0103', 'ĐHNN ngành KTC', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('27247', 'TXBAS123', 'Triết học Mác - Lênin', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('273976', 'TXFIM487', 'TTTN chuyên ngành Kế toán DNCN', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('27711', 'TXFIM487', 'TTTN chuyên ngành Kế toán DNCN', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('278185', 'TXFIM204', 'Kinh tế học vi mô', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('280343', 'TXFIM353', 'Kế toán thuế', '2024-2025', 9, 2, 'OPEN', NULL, NULL),
('283396', 'TXFIM616', 'Kế toán ngân hàng thương mại', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('285096', 'TXFIM214', 'Toán kinh tế', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('285333', 'TXFIM0303', 'Kế toán hành chính sự nghiệp', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('28998', 'TXFIM357', 'Kế toán thương mại dịch vụ', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('290346', 'TXFIM0303', 'Kế toán hành chính sự nghiệp', '2024-2025', 6, 4, 'OPEN', NULL, NULL),
('292478', 'TXFIM616', 'Kế toán ngân hàng thương mại', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('293482', 'TXFIM208', 'Quản trị học', '2024-2025', 2, 3, 'OPEN', NULL, NULL),
('2988', 'TXFIM0101', 'Lịch sử các học thuyết kinh tế', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('29969', 'TXFIM0545', 'Tổ chức công tác kế toán', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('306585', 'TXBT002', 'Phát triển kỹ năng cá nhân', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('309850', 'TXFIM484', 'Kế toán máy', '2024-2025', 10, 5, 'OPEN', NULL, NULL),
('310886', 'TXFIM356', 'Kế toán quốc tế', '2024-2025', 4, 3, 'OPEN', NULL, NULL),
('313553', 'TXFIM319', 'Kế toán tài chính 1', '2024-2025', 3, 1, 'OPEN', NULL, NULL),
('317460', 'TXFIM319', 'Kế toán tài chính 1', '2024-2025', 7, 1, 'OPEN', NULL, NULL),
('320173', 'TXELE0205', 'Kỹ thuật điện đại cương', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('3207', 'TXBT001', 'Nhập môn Internet và E-learning', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('325593', 'TXFIM488', 'KLTN chuyên ngành KT DNCN', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('327662', 'TXFIM484', 'Kế toán máy', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('328542', 'TXFIM331', 'Marketing căn bản', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('328685', 'TXFIM205', 'Kinh tế học vĩ mô', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('329853', 'TXFIM432', 'Kế toán xây dựng cơ bản', '2024-2025', 7, 5, 'OPEN', NULL, NULL),
('332412', 'TXFIM353', 'Kế toán thuế', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('332727', 'TXFIM0318', 'Kiểm toán nội bộ', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('337011', 'TXFIM431', 'Kế toán quản trị 1', '2024-2025', 4, 3, 'OPEN', NULL, NULL),
('338172', 'TXBAS0210', 'Xác suất và thống kê', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('338335', 'TXBT002', 'Phát triển kỹ năng cá nhân', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('339714', 'TXFIM485', 'Đề án kế toán tài chính', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('351665', 'TXFIM0388', 'TTCS ngành (Chuyên ngành Kế toán DNCN)', '2024-2025', 10, 4, 'OPEN', NULL, NULL),
('353209', 'TXFIM320', 'Kế toán tài chính 2', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('360003', 'TXFIM0545', 'Tổ chức công tác kế toán', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('363159', 'TXFIM617', 'Kế toán môi trường', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('365766', 'TXFIM431', 'Kế toán quản trị 1', '2024-2025', 6, 3, 'OPEN', NULL, NULL),
('365847', 'TXFIM0388', 'TTCS ngành (Chuyên ngành Kế toán DNCN)', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('367625', 'TXFIM482', 'Phân tích hoạt động kinh doanh', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('370170', 'TXFIM216', 'Lý thuyết tài chính tiền tệ', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('372047', 'TXFIM354', 'Kiểm toán tài chính', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('377558', 'TXFIM616', 'Kế toán ngân hàng thương mại', '2024-2025', 8, 6, 'OPEN', NULL, NULL),
('378207', 'TXFIM222', 'Tin học trong Kinh tế công nghiệp', '2024-2025', 4, 2, 'OPEN', NULL, NULL),
('393340', 'TXFIM0308', 'Đề án Kinh tế học', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('400617', 'TXFIM319', 'Kế toán tài chính 1', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('40621', 'TXFIM0318', 'Kiểm toán nội bộ', '2024-2025', 9, 5, 'OPEN', NULL, NULL),
('40672', 'TXFIM353', 'Kế toán thuế', '2024-2025', 4, 2, 'OPEN', NULL, NULL),
('406955', 'TXFIM0318', 'Kiểm toán nội bộ', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('406968', 'TXFIM320', 'Kế toán tài chính 2', '2024-2025', 5, 2, 'OPEN', NULL, NULL),
('407834', 'TXBAS0210', 'Xác suất và thống kê', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('408352', 'TXBAS110', 'Tư tưởng Hồ Chí Minh', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('411029', 'TXFIM204', 'Kinh tế học vi mô', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('415640', 'TXFIM616', 'Kế toán ngân hàng thương mại', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('426160', 'TXFIM538', 'Kinh tế lượng', '2024-2025', 5, 2, 'OPEN', NULL, NULL),
('427191', 'TXFIM432', 'Kế toán xây dựng cơ bản', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('43270', 'TXFIM0102', 'Định hưng nghề nghiệp ngành Quản lý công nghiệp', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('433440', 'TXFIM356', 'Kế toán quốc tế', '2024-2025', 8, 3, 'OPEN', NULL, NULL),
('436613', 'TXFIM487', 'TTTN chuyên ngành Kế toán DNCN', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('439441', 'TXFIM0318', 'Kiểm toán nội bộ', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('440272', 'TXFIM432', 'Kế toán xây dựng cơ bản', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('444357', 'TXFIM371', 'Thống kê doanh nghiệp', '2024-2025', 2, 3, 'OPEN', NULL, NULL),
('451497', 'TXFIM204', 'Kinh tế học vi mô', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('455125', 'TXFIM539', 'Đề án kế toán thuế', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('46546', 'TXFIM482', 'Phân tích hoạt động kinh doanh', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('469163', 'TXFIM0101', 'Lịch sử các học thuyết kinh tế', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('474150', 'TXBAS217', 'Lịch sử Đảng cộng sản Việt Nam', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('474245', 'TXFIM356', 'Kế toán quốc tế', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('478227', 'TXFIM617', 'Kế toán môi trường', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('479212', 'TXBT001', 'Nhập môn Internet và E-learning', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('480769', 'TXFIM487', 'TTTN chuyên ngành Kế toán DNCN', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('480854', 'TXFIM319', 'Kế toán tài chính 1', '2024-2025', 3, 1, 'OPEN', NULL, NULL),
('482124', 'TXFIM356', 'Kế toán quốc tế', '2024-2025', 4, 3, 'OPEN', NULL, NULL),
('483391', 'TXFIM482', 'Phân tích hoạt động kinh doanh', '2024-2025', 6, 4, 'OPEN', NULL, NULL),
('485406', 'TXFIM330', 'Luật kinh doanh', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('486730', 'TXFIM356', 'Kế toán quốc tế', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('486852', 'TXBT001', 'Nhập môn Internet và E-learning', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('488980', 'TXENG112', 'Tiếng Anh 1', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('489169', 'TXFIM482', 'Phân tích hoạt động kinh doanh', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('490400', 'TXFIM485', 'Đề án kế toán tài chính', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('492295', 'TXFIM0101', 'Lịch sử các học thuyết kinh tế', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('49451', 'TXFIM320', 'Kế toán tài chính 2', '2024-2025', 4, 2, 'OPEN', NULL, NULL),
('497561', 'TXFIM0308', 'Đề án Kinh tế học', '2024-2025', 2, 3, 'OPEN', NULL, NULL),
('498139', 'TXFIM431', 'Kế toán quản trị 1', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('50026', 'TXFIM617', 'Kế toán môi trường', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('500272', 'TXFIM0101', 'Lịch sử các học thuyết kinh tế', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('501714', 'TXFIM0545', 'Tổ chức công tác kế toán', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('508318', 'TXFIM319', 'Kế toán tài chính 1', '2024-2025', 4, 1, 'OPEN', NULL, NULL),
('509889', 'TXFIM330', 'Luật kinh doanh', '2024-2025', 4, 1, 'OPEN', NULL, NULL),
('510642', 'TXFIM488', 'KLTN chuyên ngành KT DNCN', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('513703', 'TXBT001', 'Nhập môn Internet và E-learning', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('51604', 'TXFIM617', 'Kế toán môi trường', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('516359', 'TXFIM488', 'KLTN chuyên ngành KT DNCN', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('516602', 'TXFIM484', 'Kế toán máy', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('516939', 'TXFIM206', 'Nguyên lý kế toán', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('517502', 'TXFIM320', 'Kế toán tài chính 2', '2024-2025', 8, 2, 'OPEN', NULL, NULL),
('520828', 'TXFIM354', 'Kiểm toán tài chính', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('523415', 'TXFIM208', 'Quản trị học', '2024-2025', 4, 3, 'OPEN', NULL, NULL),
('523546', 'TXFIM617', 'Kế toán môi trường', '2024-2025', 12, 6, 'OPEN', NULL, NULL),
('525797', 'TXFIM0318', 'Kiểm toán nội bộ', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('527156', 'TXFIM0545', 'Tổ chức công tác kế toán', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('52961', 'TXFIM0388', 'TTCS ngành (Chuyên ngành Kế toán DNCN)', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('530997', 'TXFIM214', 'Toán kinh tế', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('532221', 'TXFIM617', 'Kế toán môi trường', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('532887', 'TXFIM206', 'Nguyên lý kế toán', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('540226', 'TXFIM206', 'Nguyên lý kế toán', '2024-2025', 1, 2, 'OPEN', NULL, NULL),
('541361', 'TXFIM432', 'Kế toán xây dựng cơ bản', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('54422', 'TXFIM0102', 'Định hưng nghề nghiệp ngành Quản lý công nghiệp', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('548411', 'TXFIM485', 'Đề án kế toán tài chính', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('550005', 'TXFIM205', 'Kinh tế học vĩ mô', '2024-2025', 3, 1, 'OPEN', NULL, NULL),
('551967', 'TXFIM434', 'Kiểm toán căn bản', '2024-2025', 4, 2, 'OPEN', NULL, NULL),
('55223', 'TXFIM356', 'Kế toán quốc tế', '2024-2025', 5, 3, 'OPEN', NULL, NULL),
('552265', 'TXFIM320', 'Kế toán tài chính 2', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('55317', 'TXFIM0102', 'Định hưng nghề nghiệp ngành Quản lý công nghiệp', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('556685', 'TXFIM0303', 'Kế toán hành chính sự nghiệp', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('558795', 'TXFIM354', 'Kiểm toán tài chính', '2024-2025', 7, 5, 'OPEN', NULL, NULL),
('560844', 'TXFIM334', 'Tài chính doanh nghiệp ', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('567514', 'TXFIM0302', 'Kế toán ngân sách', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('576592', 'TXFIM484', 'Kế toán máy', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('579584', 'TXFIM353', 'Kế toán thuế', '2024-2025', 5, 2, 'OPEN', NULL, NULL),
('58084', 'TXFIM616', 'Kế toán ngân hàng thương mại', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('58291', 'TXFIM208', 'Quản trị học', '2024-2025', 2, 3, 'OPEN', NULL, NULL),
('586541', 'TXFIM0545', 'Tổ chức công tác kế toán', '2024-2025', 6, 4, 'OPEN', NULL, NULL),
('588554', 'TXFIM357', 'Kế toán thương mại dịch vụ', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('596083', 'TXFIM0388', 'TTCS ngành (Chuyên ngành Kế toán DNCN)', '2024-2025', 3, 4, 'OPEN', NULL, NULL),
('599041', 'TXBT002', 'Phát triển kỹ năng cá nhân', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('599732', 'TXFIM357', 'Kế toán thương mại dịch vụ', '2024-2025', 7, 5, 'OPEN', NULL, NULL),
('601784', 'TXFIM482', 'Phân tích hoạt động kinh doanh', '2024-2025', 11, 4, 'OPEN', NULL, NULL),
('602518', 'TXFIM357', 'Kế toán thương mại dịch vụ', '2024-2025', 9, 5, 'OPEN', NULL, NULL),
('604052', 'TXFIM432', 'Kế toán xây dựng cơ bản', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('613111', 'TXFIM330', 'Luật kinh doanh', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('61376', 'TXFIM213', 'Nguyên lý thống kê', '2024-2025', 1, 3, 'OPEN', NULL, NULL),
('617148', 'TXFIM0308', 'Đề án Kinh tế học', '2024-2025', 4, 3, 'OPEN', NULL, NULL),
('619176', 'TXFIM0303', 'Kế toán hành chính sự nghiệp', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('620248', 'TXFIM213', 'Nguyên lý thống kê', '2024-2025', 2, 3, 'OPEN', NULL, NULL),
('621247', 'TXFIM214', 'Toán kinh tế', '2024-2025', 4, 1, 'OPEN', NULL, NULL),
('623147', 'TXFIM331', 'Marketing căn bản', '2024-2025', 6, 2, 'OPEN', NULL, NULL),
('630653', 'TXFIM432', 'Kế toán xây dựng cơ bản', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('632223', 'TXFIM432', 'Kế toán xây dựng cơ bản', '2024-2025', 9, 5, 'OPEN', NULL, NULL),
('635130', 'TXFIM330', 'Luật kinh doanh', '2024-2025', 4, 1, 'OPEN', NULL, NULL),
('635956', 'TXFIM434', 'Kiểm toán căn bản', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('636461', 'TXFIM0545', 'Tổ chức công tác kế toán', '2024-2025', 10, 4, 'OPEN', NULL, NULL),
('637217', 'TXBAS305', 'Chủ nghĩa xã hội khoa học', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('656185', 'TXFIM208', 'Quản trị học', '2024-2025', 1, 3, 'OPEN', NULL, NULL),
('661388', 'TXFIM539', 'Đề án kế toán thuế', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('665609', 'TXFIM207', 'Pháp luật đại cương', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('666616', 'TXFIM485', 'Đề án kế toán tài chính', '2024-2025', 7, 5, 'OPEN', NULL, NULL),
('669299', 'TXFIM484', 'Kế toán máy', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('670628', 'TXFIM354', 'Kiểm toán tài chính', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('671487', 'TXFIM538', 'Kinh tế lượng', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('67264', 'TXBT001', 'Nhập môn Internet và E-learning', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('676754', 'TXFIM216', 'Lý thuyết tài chính tiền tệ', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('679306', 'TXFIM208', 'Quản trị học', '2024-2025', 5, 3, 'OPEN', NULL, NULL),
('68239', 'TXBT002', 'Phát triển kỹ năng cá nhân', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('684801', 'TXFIM371', 'Thống kê doanh nghiệp', '2024-2025', 2, 3, 'OPEN', NULL, NULL),
('687413', 'TXFIM0545', 'Tổ chức công tác kế toán', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('689932', 'TXFIM222', 'Tin học trong Kinh tế công nghiệp', '2024-2025', 6, 2, 'OPEN', NULL, NULL),
('692751', 'TXFIM485', 'Đề án kế toán tài chính', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('694718', 'TXFIM0318', 'Kiểm toán nội bộ', '2024-2025', 7, 5, 'OPEN', NULL, NULL),
('69637', 'TXFIM353', 'Kế toán thuế', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('702128', 'TXFIM538', 'Kinh tế lượng', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('709259', 'TXFIM357', 'Kế toán thương mại dịch vụ', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('710734', 'TXFIM216', 'Lý thuyết tài chính tiền tệ', '2024-2025', 5, 2, 'OPEN', NULL, NULL),
('712272', 'TXFIM371', 'Thống kê doanh nghiệp', '2024-2025', 8, 3, 'OPEN', NULL, NULL),
('717982', 'TXFIM488', 'KLTN chuyên ngành KT DNCN', '2024-2025', 12, 6, 'OPEN', NULL, NULL),
('719771', 'TXENG113', 'Tiếng Anh 2', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('723125', 'TXFIM222', 'Tin học trong Kinh tế công nghiệp', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('726008', 'TXFIM484', 'Kế toán máy', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('72669', 'TXFIM616', 'Kế toán ngân hàng thương mại', '2024-2025', 12, 6, 'OPEN', NULL, NULL),
('727178', 'TXFIM205', 'Kinh tế học vĩ mô', '2024-2025', 3, 1, 'OPEN', NULL, NULL),
('727426', 'TXFIM0302', 'Kế toán ngân sách', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('729230', 'TXFIM353', 'Kế toán thuế', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('730287', 'TXFIM204', 'Kinh tế học vi mô', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('733197', 'TXFIM488', 'KLTN chuyên ngành KT DNCN', '2024-2025', 8, 6, 'OPEN', NULL, NULL),
('733294', 'TXFIM331', 'Marketing căn bản', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('734139', 'TXFIM0388', 'TTCS ngành (Chuyên ngành Kế toán DNCN)', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('738336', 'TXFIM214', 'Toán kinh tế', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('739465', 'TXFIM0103', 'ĐHNN ngành KTC', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('743896', 'TXFIM485', 'Đề án kế toán tài chính', '2024-2025', 11, 5, 'OPEN', NULL, NULL),
('746609', 'TXFIM487', 'TTTN chuyên ngành Kế toán DNCN', '2024-2025', 8, 6, 'OPEN', NULL, NULL),
('752993', 'TXFIM434', 'Kiểm toán căn bản', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('753808', 'TXFIM431', 'Kế toán quản trị 1', '2024-2025', 11, 3, 'OPEN', NULL, NULL),
('755015', 'TXFIM320', 'Kế toán tài chính 2', '2024-2025', 4, 2, 'OPEN', NULL, NULL),
('756027', 'TXFIM617', 'Kế toán môi trường', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('757092', 'TXFIM352', 'Nghiệp vụ ngân hàng thương mại', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('761932', 'TXFIM354', 'Kiểm toán tài chính', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('763635', 'TXBT001', 'Nhập môn Internet và E-learning', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('770278', 'TXFIM482', 'Phân tích hoạt động kinh doanh', '2024-2025', 7, 4, 'OPEN', NULL, NULL),
('776326', 'TXFIM357', 'Kế toán thương mại dịch vụ', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('777193', 'TXFIM0318', 'Kiểm toán nội bộ', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('778861', 'TXFIM616', 'Kế toán ngân hàng thương mại', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('789934', 'TXFIM487', 'TTTN chuyên ngành Kế toán DNCN', '2024-2025', 12, 6, 'OPEN', NULL, NULL),
('792048', 'TXFIM488', 'KLTN chuyên ngành KT DNCN', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('794239', 'TXFIM216', 'Lý thuyết tài chính tiền tệ', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('794321', 'TXFIM431', 'Kế toán quản trị 1', '2024-2025', 5, 3, 'OPEN', NULL, NULL),
('802550', 'TXFIM0545', 'Tổ chức công tác kế toán', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('804696', 'TXFIM331', 'Marketing căn bản', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('808869', 'TXFIM206', 'Nguyên lý kế toán', '2024-2025', 1, 2, 'OPEN', NULL, NULL),
('808904', 'TXFIM214', 'Toán kinh tế', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('809826', 'TXFIM0303', 'Kế toán hành chính sự nghiệp', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('810697', 'TXFIM539', 'Đề án kế toán thuế', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('812424', 'TXFIM356', 'Kế toán quốc tế', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('817753', 'TXFIM0318', 'Kiểm toán nội bộ', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('818263', 'TXFIM205', 'Kinh tế học vĩ mô', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('819199', 'TXFIM482', 'Phân tích hoạt động kinh doanh', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('819349', 'TXFIM0302', 'Kế toán ngân sách', '2024-2025', 8, 4, 'OPEN', NULL, NULL),
('824175', 'TXFIM0388', 'TTCS ngành (Chuyên ngành Kế toán DNCN)', '2024-2025', 3, 4, 'OPEN', NULL, NULL),
('827139', 'TXFIM334', 'Tài chính doanh nghiệp ', '2024-2025', 4, 5, 'OPEN', NULL, NULL),
('832993', 'TXFIM371', 'Thống kê doanh nghiệp', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('833712', 'TXFIM320', 'Kế toán tài chính 2', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('837089', 'TXFIM334', 'Tài chính doanh nghiệp ', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('837596', 'TXBT002', 'Phát triển kỹ năng cá nhân', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('846306', 'TXFIM538', 'Kinh tế lượng', '2024-2025', 4, 2, 'OPEN', NULL, NULL),
('846731', 'TXFIM319', 'Kế toán tài chính 1', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('847530', 'TXFIM205', 'Kinh tế học vĩ mô', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('848139', 'TXFIM357', 'Kế toán thương mại dịch vụ', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('851933', 'TXFIM487', 'TTTN chuyên ngành Kế toán DNCN', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('852677', 'TXFIM371', 'Thống kê doanh nghiệp', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('854894', 'TXFIM354', 'Kiểm toán tài chính', '2024-2025', 9, 5, 'OPEN', NULL, NULL),
('858675', 'TXFIM0303', 'Kế toán hành chính sự nghiệp', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('860534', 'TXFIM434', 'Kiểm toán căn bản', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('861404', 'TXFIM431', 'Kế toán quản trị 1', '2024-2025', 5, 3, 'OPEN', NULL, NULL),
('863313', 'TXFIM320', 'Kế toán tài chính 2', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('864850', 'TXFIM213', 'Nguyên lý thống kê', '2024-2025', 2, 3, 'OPEN', NULL, NULL),
('865959', 'TXBT002', 'Phát triển kỹ năng cá nhân', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('869095', 'TXFIM0103', 'ĐHNN ngành KTC', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('875127', 'TXFIM334', 'Tài chính doanh nghiệp ', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('877107', 'TXFIM538', 'Kinh tế lượng', '2024-2025', 3, 2, 'OPEN', NULL, NULL),
('88233', 'TXFIM207', 'Pháp luật đại cương', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('884356', 'TXBAS215', 'Kinh tế chính trị Mác-Lênin', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('888902', 'TXFIM485', 'Đề án kế toán tài chính', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('891814', 'TXFIM205', 'Kinh tế học vĩ mô', '2024-2025', 3, 1, 'OPEN', NULL, NULL),
('892807', 'TXFIM431', 'Kế toán quản trị 1', '2024-2025', 4, 3, 'OPEN', NULL, NULL),
('898683', 'TXFIM488', 'KLTN chuyên ngành KT DNCN', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('899690', 'TXFIM434', 'Kiểm toán căn bản', '2024-2025', 7, 2, 'OPEN', NULL, NULL),
('903912', 'TXFIM330', 'Luật kinh doanh', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('906522', 'TXBT002', 'Phát triển kỹ năng cá nhân', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('910860', 'TXFIM214', 'Toán kinh tế', '2024-2025', 1, 1, 'OPEN', NULL, NULL),
('911178', 'TXBAS215', 'Kinh tế chính trị Mác-Lênin', '2024-2025', 3, 1, 'OPEN', NULL, NULL),
('913151', 'TXFIM0308', 'Đề án Kinh tế học', '2024-2025', 4, 3, 'OPEN', NULL, NULL),
('916342', 'TXFIM485', 'Đề án kế toán tài chính', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('919400', 'TXFIM539', 'Đề án kế toán thuế', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('930257', 'TXFIM484', 'Kế toán máy', '2024-2025', 6, 5, 'OPEN', NULL, NULL),
('931207', 'TXFIM539', 'Đề án kế toán thuế', '2024-2025', 6, 4, 'OPEN', NULL, NULL),
('932665', 'TXFIM432', 'Kế toán xây dựng cơ bản', '2024-2025', 5, 5, 'OPEN', NULL, NULL),
('934681', 'TXFIM208', 'Quản trị học', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('935811', 'TXFIM352', 'Nghiệp vụ ngân hàng thương mại', '2024-2025', 3, 3, 'OPEN', NULL, NULL),
('9392', 'TXFIM539', 'Đề án kế toán thuế', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('94169', 'TXFIM617', 'Kế toán môi trường', '2024-2025', 8, 6, 'OPEN', NULL, NULL),
('943720', 'TXFIM319', 'Kế toán tài chính 1', '2024-2025', 2, 1, 'OPEN', NULL, NULL),
('946599', 'TXFIM539', 'Đề án kế toán thuế', '2024-2025', 11, 4, 'OPEN', NULL, NULL),
('951286', 'TXFIM487', 'TTTN chuyên ngành Kế toán DNCN', '2024-2025', 7, 6, 'OPEN', NULL, NULL),
('951512', 'TXFIM616', 'Kế toán ngân hàng thương mại', '2024-2025', 6, 6, 'OPEN', NULL, NULL),
('95288', 'TXFIM0302', 'Kế toán ngân sách', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('957055', 'TXFIM319', 'Kế toán tài chính 1', '2024-2025', 3, 1, 'OPEN', NULL, NULL),
('961546', 'TXFIM353', 'Kế toán thuế', '2024-2025', 4, 2, 'OPEN', NULL, NULL),
('966710', 'TXFIM334', 'Tài chính doanh nghiệp ', '2024-2025', 4, 5, 'OPEN', NULL, NULL),
('96834', 'TXELE0205', 'Kỹ thuật điện đại cương', '2024-2025', 2, 2, 'OPEN', NULL, NULL),
('972867', 'TXFIM0303', 'Kế toán hành chính sự nghiệp', '2024-2025', 5, 4, 'OPEN', NULL, NULL),
('976414', 'TXFIM434', 'Kiểm toán căn bản', '2024-2025', 1, 2, 'OPEN', NULL, NULL),
('981853', 'TXFIM482', 'Phân tích hoạt động kinh doanh', '2024-2025', 4, 4, 'OPEN', NULL, NULL),
('988873', 'TXFIM482', 'Phân tích hoạt động kinh doanh', '2024-2025', 6, 4, 'OPEN', NULL, NULL),
('997410', 'TXFIM538', 'Kinh tế lượng', '2024-2025', 4, 2, 'OPEN', NULL, NULL),
('LHP_TXBAS0210_1', 'TXBAS0210', 'Lớp HP TXBAS0210 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXBAS0210_2', 'TXBAS0210', 'Lớp HP TXBAS0210 - HK2', '2024-2025', 2, 1, 'Mở', NULL, NULL),
('LHP_TXBAS123_2', 'TXBAS123', 'Lớp HP TXBAS123 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXBAS215_1', 'TXBAS215', 'Lớp HP TXBAS215 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXBAS215_3', 'TXBAS215', 'Lớp HP TXBAS215 - HK3', '2024-2025', 3, 1, 'Mở', NULL, NULL),
('LHP_TXBAS305_4', 'TXBAS305', 'Lớp HP TXBAS305 - HK4', '2024-2025', 4, 4, 'Mở', NULL, NULL),
('LHP_TXBT001_1', 'TXBT001', 'Lớp HP TXBT001 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXBT002_1', 'TXBT002', 'Lớp HP TXBT002 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXELE0205_2', 'TXELE0205', 'Lớp HP TXELE0205 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXELE0205_3', 'TXELE0205', 'Lớp HP TXELE0205 - HK3', '2024-2025', 3, 2, 'Mở', NULL, NULL),
('LHP_TXENG112_2', 'TXENG112', 'Lớp HP TXENG112 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXENG113_3', 'TXENG113', 'Lớp HP TXENG113 - HK3', '2024-2025', 3, 3, 'Mở', NULL, NULL),
('LHP_TXENG217_4', 'TXENG217', 'Lớp HP TXENG217 - HK4', '2024-2025', 4, 4, 'Mở', NULL, NULL),
('LHP_TXFIM0101_1', 'TXFIM0101', 'Lớp HP TXFIM0101 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXFIM0102_1', 'TXFIM0102', 'Lớp HP TXFIM0102 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXFIM0103_1', 'TXFIM0103', 'Lớp HP TXFIM0103 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXFIM0302_4', 'TXFIM0302', 'Lớp HP TXFIM0302 - HK4', '2024-2025', 4, 4, 'Mở', NULL, NULL),
('LHP_TXFIM0303_4', 'TXFIM0303', 'Lớp HP TXFIM0303 - HK4', '2024-2025', 4, 4, 'Mở', NULL, NULL),
('LHP_TXFIM0308_2', 'TXFIM0308', 'Lớp HP TXFIM0308 - HK2', '2024-2025', 2, 3, 'Mở', NULL, NULL),
('LHP_TXFIM0308_3', 'TXFIM0308', 'Lớp HP TXFIM0308 - HK3', '2024-2025', 3, 3, 'Mở', NULL, NULL),
('LHP_TXFIM0308_4', 'TXFIM0308', 'Lớp HP TXFIM0308 - HK4', '2024-2025', 4, 3, 'Mở', NULL, NULL),
('LHP_TXFIM0388_3', 'TXFIM0388', 'Lớp HP TXFIM0388 - HK3', '2024-2025', 3, 4, 'Mở', NULL, NULL),
('LHP_TXFIM0388_4', 'TXFIM0388', 'Lớp HP TXFIM0388 - HK4', '2024-2025', 4, 4, 'Mở', NULL, NULL),
('LHP_TXFIM0545_4', 'TXFIM0545', 'Lớp HP TXFIM0545 - HK4', '2024-2025', 4, 4, 'Mở', NULL, NULL),
('LHP_TXFIM204_1', 'TXFIM204', 'Lớp HP TXFIM204 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXFIM204_2', 'TXFIM204', 'Lớp HP TXFIM204 - HK2', '2024-2025', 2, 1, 'Mở', NULL, NULL),
('LHP_TXFIM205_1', 'TXFIM205', 'Lớp HP TXFIM205 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXFIM205_2', 'TXFIM205', 'Lớp HP TXFIM205 - HK2', '2024-2025', 2, 1, 'Mở', NULL, NULL),
('LHP_TXFIM205_3', 'TXFIM205', 'Lớp HP TXFIM205 - HK3', '2024-2025', 3, 1, 'Mở', NULL, NULL),
('LHP_TXFIM206_1', 'TXFIM206', 'Lớp HP TXFIM206 - HK1', '2024-2025', 1, 2, 'Mở', NULL, NULL),
('LHP_TXFIM206_2', 'TXFIM206', 'Lớp HP TXFIM206 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXFIM206_3', 'TXFIM206', 'Lớp HP TXFIM206 - HK3', '2024-2025', 3, 2, 'Mở', NULL, NULL),
('LHP_TXFIM207_2', 'TXFIM207', 'Lớp HP TXFIM207 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXFIM208_1', 'TXFIM208', 'Lớp HP TXFIM208 - HK1', '2024-2025', 1, 3, 'Mở', NULL, NULL),
('LHP_TXFIM208_2', 'TXFIM208', 'Lớp HP TXFIM208 - HK2', '2024-2025', 2, 3, 'Mở', NULL, NULL),
('LHP_TXFIM208_3', 'TXFIM208', 'Lớp HP TXFIM208 - HK3', '2024-2025', 3, 3, 'Mở', NULL, NULL),
('LHP_TXFIM208_4', 'TXFIM208', 'Lớp HP TXFIM208 - HK4', '2024-2025', 4, 3, 'Mở', NULL, NULL),
('LHP_TXFIM213_1', 'TXFIM213', 'Lớp HP TXFIM213 - HK1', '2024-2025', 1, 3, 'Mở', NULL, NULL),
('LHP_TXFIM213_2', 'TXFIM213', 'Lớp HP TXFIM213 - HK2', '2024-2025', 2, 3, 'Mở', NULL, NULL),
('LHP_TXFIM213_3', 'TXFIM213', 'Lớp HP TXFIM213 - HK3', '2024-2025', 3, 3, 'Mở', NULL, NULL),
('LHP_TXFIM214_1', 'TXFIM214', 'Lớp HP TXFIM214 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXFIM214_2', 'TXFIM214', 'Lớp HP TXFIM214 - HK2', '2024-2025', 2, 1, 'Mở', NULL, NULL),
('LHP_TXFIM214_4', 'TXFIM214', 'Lớp HP TXFIM214 - HK4', '2024-2025', 4, 1, 'Mở', NULL, NULL),
('LHP_TXFIM216_2', 'TXFIM216', 'Lớp HP TXFIM216 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXFIM216_3', 'TXFIM216', 'Lớp HP TXFIM216 - HK3', '2024-2025', 3, 2, 'Mở', NULL, NULL),
('LHP_TXFIM222_2', 'TXFIM222', 'Lớp HP TXFIM222 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXFIM222_3', 'TXFIM222', 'Lớp HP TXFIM222 - HK3', '2024-2025', 3, 2, 'Mở', NULL, NULL),
('LHP_TXFIM222_4', 'TXFIM222', 'Lớp HP TXFIM222 - HK4', '2024-2025', 4, 2, 'Mở', NULL, NULL),
('LHP_TXFIM319_1', 'TXFIM319', 'Lớp HP TXFIM319 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXFIM319_2', 'TXFIM319', 'Lớp HP TXFIM319 - HK2', '2024-2025', 2, 1, 'Mở', NULL, NULL),
('LHP_TXFIM319_3', 'TXFIM319', 'Lớp HP TXFIM319 - HK3', '2024-2025', 3, 1, 'Mở', NULL, NULL),
('LHP_TXFIM319_4', 'TXFIM319', 'Lớp HP TXFIM319 - HK4', '2024-2025', 4, 1, 'Mở', NULL, NULL),
('LHP_TXFIM320_2', 'TXFIM320', 'Lớp HP TXFIM320 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXFIM320_3', 'TXFIM320', 'Lớp HP TXFIM320 - HK3', '2024-2025', 3, 2, 'Mở', NULL, NULL),
('LHP_TXFIM320_4', 'TXFIM320', 'Lớp HP TXFIM320 - HK4', '2024-2025', 4, 2, 'Mở', NULL, NULL),
('LHP_TXFIM330_1', 'TXFIM330', 'Lớp HP TXFIM330 - HK1', '2024-2025', 1, 1, 'Mở', NULL, NULL),
('LHP_TXFIM330_4', 'TXFIM330', 'Lớp HP TXFIM330 - HK4', '2024-2025', 4, 1, 'Mở', NULL, NULL),
('LHP_TXFIM331_1', 'TXFIM331', 'Lớp HP TXFIM331 - HK1', '2024-2025', 1, 2, 'Mở', NULL, NULL),
('LHP_TXFIM331_2', 'TXFIM331', 'Lớp HP TXFIM331 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXFIM331_3', 'TXFIM331', 'Lớp HP TXFIM331 - HK3', '2024-2025', 3, 2, 'Mở', NULL, NULL),
('LHP_TXFIM334_4', 'TXFIM334', 'Lớp HP TXFIM334 - HK4', '2024-2025', 4, 5, 'Mở', NULL, NULL),
('LHP_TXFIM352_3', 'TXFIM352', 'Lớp HP TXFIM352 - HK3', '2024-2025', 3, 3, 'Mở', NULL, NULL),
('LHP_TXFIM353_2', 'TXFIM353', 'Lớp HP TXFIM353 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXFIM353_3', 'TXFIM353', 'Lớp HP TXFIM353 - HK3', '2024-2025', 3, 2, 'Mở', NULL, NULL),
('LHP_TXFIM353_4', 'TXFIM353', 'Lớp HP TXFIM353 - HK4', '2024-2025', 4, 2, 'Mở', NULL, NULL),
('LHP_TXFIM356_3', 'TXFIM356', 'Lớp HP TXFIM356 - HK3', '2024-2025', 3, 3, 'Mở', NULL, NULL),
('LHP_TXFIM356_4', 'TXFIM356', 'Lớp HP TXFIM356 - HK4', '2024-2025', 4, 3, 'Mở', NULL, NULL),
('LHP_TXFIM371_2', 'TXFIM371', 'Lớp HP TXFIM371 - HK2', '2024-2025', 2, 3, 'Mở', NULL, NULL),
('LHP_TXFIM371_3', 'TXFIM371', 'Lớp HP TXFIM371 - HK3', '2024-2025', 3, 3, 'Mở', NULL, NULL),
('LHP_TXFIM431_3', 'TXFIM431', 'Lớp HP TXFIM431 - HK3', '2024-2025', 3, 3, 'Mở', NULL, NULL),
('LHP_TXFIM431_4', 'TXFIM431', 'Lớp HP TXFIM431 - HK4', '2024-2025', 4, 3, 'Mở', NULL, NULL),
('LHP_TXFIM434_1', 'TXFIM434', 'Lớp HP TXFIM434 - HK1', '2024-2025', 1, 2, 'Mở', NULL, NULL),
('LHP_TXFIM434_2', 'TXFIM434', 'Lớp HP TXFIM434 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXFIM434_3', 'TXFIM434', 'Lớp HP TXFIM434 - HK3', '2024-2025', 3, 2, 'Mở', NULL, NULL),
('LHP_TXFIM434_4', 'TXFIM434', 'Lớp HP TXFIM434 - HK4', '2024-2025', 4, 2, 'Mở', NULL, NULL),
('LHP_TXFIM482_4', 'TXFIM482', 'Lớp HP TXFIM482 - HK4', '2024-2025', 4, 4, 'Mở', NULL, NULL),
('LHP_TXFIM538_2', 'TXFIM538', 'Lớp HP TXFIM538 - HK2', '2024-2025', 2, 2, 'Mở', NULL, NULL),
('LHP_TXFIM538_3', 'TXFIM538', 'Lớp HP TXFIM538 - HK3', '2024-2025', 3, 2, 'Mở', NULL, NULL),
('LHP_TXFIM538_4', 'TXFIM538', 'Lớp HP TXFIM538 - HK4', '2024-2025', 4, 2, 'Mở', NULL, NULL),
('LHP_TXFIM539_4', 'TXFIM539', 'Lớp HP TXFIM539 - HK4', '2024-2025', 4, 4, 'Mở', NULL, NULL);

--
-- Bẫy `lop_hoc_phan`
--
DELIMITER $$
CREATE TRIGGER `trg_auto_fill_hoc_ky_chuan` BEFORE INSERT ON `lop_hoc_phan` FOR EACH ROW BEGIN
    IF NEW.hoc_ky_chuan IS NULL THEN
        SET NEW.hoc_ky_chuan = (
            SELECT ttc.hoc_ky_chuan
            FROM tien_trinh_chuan ttc
            WHERE ttc.ma_mon = NEW.ma_mon
            LIMIT 1
        );
    END IF;
END
$$
DELIMITER ;

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `mon_hoc`
--

CREATE TABLE `mon_hoc` (
  `ma_mon` varchar(20) NOT NULL,
  `ten_mon` varchar(200) NOT NULL,
  `so_tin_chi` int(11) NOT NULL,
  `ty_le_diem_thanh_phan` int(11) DEFAULT 30,
  `ty_le_diem_thi` int(11) DEFAULT 70,
  `loai_mon` varchar(30) DEFAULT NULL,
  `ghi_chu` varchar(50) DEFAULT NULL
) ;

--
-- Đang đổ dữ liệu cho bảng `mon_hoc`
--

INSERT INTO `mon_hoc` (`ma_mon`, `ten_mon`, `so_tin_chi`, `ty_le_diem_thanh_phan`, `ty_le_diem_thi`, `loai_mon`, `ghi_chu`) VALUES
('TXBAS0108', 'Đại số tuyến tính', 3, 30, 70, 'Đại cương', 'Đại cương'),
('TXBAS0210', 'Xác suất và thống kê', 2, 30, 70, 'Đại cương', 'Giáo dục đại cương'),
('TXBAS110', 'Tư tưởng Hồ Chí Minh', 2, 30, 70, 'Đại cương', 'Giáo dục đại cương (học trước TXBAS217)'),
('TXBAS123', 'Triết học Mác - Lênin', 3, 30, 70, 'Đại cương', 'Giáo dục đại cương'),
('TXBAS215', 'Kinh tế chính trị Mác-Lênin', 2, 30, 70, 'Đại cương', 'Giáo dục đại cương (học trước TXBAS123)'),
('TXBAS217', 'Lịch sử Đảng cộng sản Việt Nam', 2, 30, 70, NULL, 'Giáo dục đại cương (học trước TXBAS305)'),
('TXBAS305', 'Chủ nghĩa xã hội khoa học', 2, 30, 70, NULL, 'Giáo dục đại cương (học trước TXBAS215)'),
('TXBT001', 'Nhập môn Internet và E-learning', 3, 30, 70, NULL, 'Khối bổ sung (bắt buộc ở hầu hết chương trình)'),
('TXBT002', 'Phát triển kỹ năng cá nhân', 3, 30, 70, NULL, 'Khối bổ sung'),
('TXELE0205', 'Kỹ thuật điện đại cương', 3, 30, 70, NULL, 'Kiến thức liên ngành'),
('TXENG112', 'Tiếng Anh 1', 3, 30, 70, NULL, 'Giáo dục đại cương'),
('TXENG113', 'Tiếng Anh 2', 3, 30, 70, NULL, 'Học trước: TXENG112'),
('TXENG217', 'Tiếng Anh 3', 3, 30, 70, NULL, 'Học trước: TXENG113'),
('TXFIM0101', 'Lịch sử các học thuyết kinh tế', 2, 30, 70, NULL, 'Tự chọn bổ trợ (trong 3 HP chọn 2)'),
('TXFIM0102', 'Định hưng nghề nghiệp ngành Quản lý công nghiệp', 2, 30, 70, NULL, 'Học phần tự chọn'),
('TXFIM0103', 'ĐHNN ngành KTC', 2, 30, 70, NULL, 'Tự chọn bổ trợ (trong 3 HP chọn 2)'),
('TXFIM0301', 'Tin học trong QLC', 3, 30, 70, NULL, 'Khối kiến thức giáo dục đại cương '),
('TXFIM0302', 'Kế toán ngân sách', 3, 30, 70, NULL, 'Học trước TXFIM206'),
('TXFIM0303', 'Kế toán hành chính sự nghiệp', 3, 30, 70, NULL, 'Tự chọn (cơ sở ngành/chuyên ngành)'),
('TXFIM0308', 'Đề án Kinh tế học', 1, 30, 70, NULL, 'Đại cương'),
('TXFIM0318', 'Kiểm toán nội bộ', 3, 30, 70, NULL, ' Học phần tự chọn'),
('TXFIM0388', 'TTCS ngành (Chuyên ngành Kế toán DNCN)', 2, 30, 70, NULL, 'Cơ sở ngành (Thực tập cơ sở chuyên ngành)'),
('TXFIM0545', 'Tổ chức công tác kế toán', 4, 30, 70, NULL, 'Bắt buộc chuyên ngành'),
('TXFIM204', 'Kinh tế học vi mô', 3, 30, 70, NULL, 'Nhóm ngành'),
('TXFIM205', 'Kinh tế học vĩ mô', 3, 30, 70, NULL, 'Học trước: TXFIM204'),
('TXFIM206', 'Nguyên lý kế toán', 3, 30, 70, NULL, 'Cơ sở ngành/chuyên ngành'),
('TXFIM207', 'Pháp luật đại cương', 2, 30, 70, NULL, 'Giáo dục đại cương'),
('TXFIM208', 'Quản trị học', 3, 30, 70, NULL, 'Nhóm ngành'),
('TXFIM213', 'Nguyên lý thống kê', 2, 30, 70, NULL, 'Nhóm ngành'),
('TXFIM214', 'Toán kinh tế', 3, 30, 70, NULL, 'Nhóm ngành'),
('TXFIM216', 'Lý thuyết tài chính tiền tệ', 3, 30, 70, NULL, 'Nhóm ngành'),
('TXFIM222', 'Tin học trong Kinh tế công nghiệp', 2, 30, 70, NULL, 'Đại cương'),
('TXFIM319', 'Kế toán tài chính 1', 3, 30, 70, NULL, 'Bắt buộc chuyên ngành'),
('TXFIM320', 'Kế toán tài chính 2', 3, 30, 70, NULL, 'Học trước: TXFIM319'),
('TXFIM330', 'Luật kinh doanh', 2, 30, 70, NULL, 'Nhóm ngành, học trước: TXFIM207'),
('TXFIM331', 'Marketing căn bản', 3, 30, 70, NULL, 'Nhóm ngành'),
('TXFIM334', 'Tài chính doanh nghiệp ', 3, 30, 70, NULL, 'Kiến thức nhóm ngành'),
('TXFIM352', 'Nghiệp vụ ngân hàng thương mại', 2, 30, 70, NULL, 'Cơ sở ngành'),
('TXFIM353', 'Kế toán thuế', 3, 30, 70, NULL, 'Bắt buộc chuyên ngành'),
('TXFIM354', 'Kiểm toán tài chính', 3, 30, 70, NULL, 'Học trước TXFIM434'),
('TXFIM356', 'Kế toán quốc tế', 3, 30, 70, NULL, 'Bắt buộc chuyên ngành'),
('TXFIM357', 'Kế toán thương mại dịch vụ', 3, 30, 70, NULL, 'Học trước TXFIM206'),
('TXFIM371', 'Thống kê doanh nghiệp', 3, 30, 70, NULL, 'Học trước: TXFIM213 + TXFIM205'),
('TXFIM431', 'Kế toán quản trị 1', 4, 30, 70, NULL, 'Cơ sở ngành, học trước liên quan'),
('TXFIM432', 'Kế toán xây dựng cơ bản', 3, 30, 70, NULL, 'Học phần tự chọn'),
('TXFIM434', 'Kiểm toán căn bản', 3, 30, 70, NULL, 'Bắt buộc cơ sở ngành'),
('TXFIM482', 'Phân tích hoạt động kinh doanh', 3, 30, 70, NULL, 'Học trước: TXFIM371 + TXFIM206'),
('TXFIM484', 'Kế toán máy', 4, 30, 70, NULL, 'Khối kiến thức chuyên ngành'),
('TXFIM485', 'Đề án kế toán tài chính', 1, 30, 70, NULL, 'Khối kiến thức chuyên ngành'),
('TXFIM487', 'TTTN chuyên ngành Kế toán DNCN', 3, 30, 70, NULL, 'Thực tập và Khóa luận tốt nghiệp'),
('TXFIM488', 'KLTN chuyên ngành KT DNCN', 6, 30, 70, NULL, 'Thực tập và Khóa luận tốt nghiệp'),
('TXFIM538', 'Kinh tế lượng', 3, 30, 70, NULL, 'Học trước: TXFIM205 + TXBAS0210'),
('TXFIM539', 'Đề án kế toán thuế', 1, 30, 70, NULL, 'Khối kiến thức chuyên ngành'),
('TXFIM616', 'Kế toán ngân hàng thương mại', 3, 30, 70, NULL, 'Tự chọn'),
('TXFIM617', 'Kế toán môi trường', 3, 30, 70, NULL, 'Kiến thức chuyên ngành thay thế'),
('TXMEC0336', 'Kỹ thuật cơ khí đại cương', 3, 30, 70, NULL, 'Kiến thức liên ngành');

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `mon_tien_quyet`
--

CREATE TABLE `mon_tien_quyet` (
  `id` int(11) NOT NULL,
  `ma_mon` varchar(20) NOT NULL,
  `ma_mon_tien_quyet` varchar(20) NOT NULL,
  `loai_tien_quyet` varchar(20) NOT NULL,
  `ghi_chu` varchar(255) DEFAULT NULL
) ;

--
-- Đang đổ dữ liệu cho bảng `mon_tien_quyet`
--

INSERT INTO `mon_tien_quyet` (`id`, `ma_mon`, `ma_mon_tien_quyet`, `loai_tien_quyet`, `ghi_chu`) VALUES
(20, 'TXBAS215', 'TXBAS123', 'Trước', NULL),
(21, 'TXBAS305', 'TXBAS215', 'Trước', NULL),
(22, 'TXBAS217', 'TXBAS305', 'Trước', NULL),
(23, 'TXBAS110', 'TXBAS217', 'Trước', NULL),
(24, 'TXENG113', 'TXENG112', 'Trước', NULL),
(25, 'TXENG217', 'TXENG113', 'Trước', NULL),
(26, 'TXFIM205', 'TXFIM204', 'Trước', NULL),
(27, 'TXFIM0308', 'TXFIM205', 'Trước', NULL),
(28, 'TXFIM216', 'TXFIM205', 'Trước', NULL),
(29, 'TXFIM213', 'TXFIM204', 'Trước', NULL),
(30, 'TXFIM213', 'TXBAS0210', 'Trước', NULL),
(31, 'TXFIM371', 'TXFIM213', 'Trước', NULL),
(32, 'TXFIM371', 'TXFIM205', 'Trước', NULL),
(33, 'TXFIM482', 'TXFIM371', 'Trước', NULL),
(34, 'TXFIM482', 'TXFIM206', 'Trước', NULL),
(35, 'TXFIM334', 'TXFIM206', 'Trước', NULL),
(36, 'TXFIM538', 'TXFIM205', 'Trước', NULL),
(37, 'TXFIM538', 'TXBAS0210', 'Trước', NULL),
(38, 'TXFIM319', 'TXFIM206', 'Trước', NULL),
(39, 'TXFIM320', 'TXFIM319', 'Trước', NULL),
(40, 'TXFIM431', 'TXFIM371', 'Trước', NULL),
(41, 'TXFIM431', 'TXFIM319', 'Trước', NULL),
(42, 'TXFIM434', 'TXFIM206', 'Trước', NULL),
(43, 'TXFIM485', 'TXFIM319', 'Trước', NULL),
(44, 'TXFIM484', 'TXFIM320', 'Trước', NULL),
(45, 'TXFIM330', 'TXFIM207', 'Trước', NULL),
(46, 'TXFIM0388', 'TXFIM206', 'Trước', NULL),
(47, 'TXFIM487', 'TXFIM0545', 'Trước', NULL),
(48, 'TXFIM371', 'TXFIM213', 'Trước', NULL),
(49, 'TXFIM371', 'TXFIM205', 'Trước', NULL),
(50, 'TXFIM538', 'TXFIM205', 'Trước', NULL),
(51, 'TXFIM538', 'TXBAS0210', 'Trước', NULL);

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `nganh`
--

CREATE TABLE `nganh` (
  `ma_nganh` varchar(20) NOT NULL,
  `ten_nganh` varchar(200) NOT NULL,
  `mo_ta` varchar(500) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `nganh`
--

INSERT INTO `nganh` (`ma_nganh`, `ten_nganh`, `mo_ta`) VALUES
('510601', 'Quản lý công nghiệp', NULL),
('510604', 'Kinh tế Công nghiệp', NULL),
('580201', 'Kỹ thuật xây dựng', NULL);

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `sinh_vien`
--

CREATE TABLE `sinh_vien` (
  `ma_sv` varchar(20) NOT NULL,
  `ho_ten` varchar(100) NOT NULL,
  `ngay_sinh` date DEFAULT NULL,
  `gioi_tinh` varchar(10) DEFAULT NULL,
  `email` varchar(100) DEFAULT NULL,
  `sdt` varchar(20) DEFAULT NULL,
  `ma_ctdt` varchar(20) NOT NULL,
  `nam_nhap_hoc` int(11) NOT NULL,
  `trang_thai` varchar(20) DEFAULT 'Đang học'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `sinh_vien`
--

INSERT INTO `sinh_vien` (`ma_sv`, `ho_ten`, `ngay_sinh`, `gioi_tinh`, `email`, `sdt`, `ma_ctdt`, `nam_nhap_hoc`, `trang_thai`) VALUES
('HN231510604001', 'Lương Hải Dương', '1991-06-23', 'Nam', 'luonghaiduong@tnut.com', '486985961', 'KTCN-ĐHG', 2023, 'Đang học'),
('HN231510604002', 'Nguyễn Thị Hà', '1995-08-26', 'Nữ', 'nguyenthitha@tnut.com', '873844693', 'KTCN-ĐHG', 2023, 'Bỏ học'),
('HN231510604003', 'Đoàn Thị Huyền', '1995-08-20', 'Nữ', 'doanthihuyen@tnut.com', '753507985', 'KTCN-ĐHX', 2023, 'Đang học'),
('HN232510604001', 'Trần Văn Ban', '1997-12-15', 'Nam', 'tranvanban@tnut.com', '696359295', 'KTCN-CĐX', 2023, 'Đang học'),
('HN232510604002', 'Nghiêm Thị Hồng Loan', '2002-09-22', 'Nữ', 'nghiemthihongloan@tnut.com', '246445698', 'KTCN-CĐG', 2023, 'Đang học'),
('HN232510604003', 'Nguyễn Thị Thu Hằng', '1989-03-28', 'Nữ', 'nguyenthithuhang@tnut.com', '937547695', 'KTCN-CĐĐ', 2023, 'Đang học'),
('HN234510604001', 'Hồ Thị Lan Anh', '2005-09-03', 'Nữ', 'holananh@tnut.com', '606502402', 'KTCN-THPT', 2023, 'Đang học'),
('HN234510604002', 'Nguyễn Nông Thanh Hòa', '1992-07-29', 'Nam', 'nguyennongthhoa@tnut.com', '46707980', 'KTCN-THPT', 2023, 'Đang học'),
('HN234510604003', 'Nguyễn Việt Cường', '1988-07-07', 'Nam', 'nguyenvietcuong@tnut.com', '820071787', 'KTCN-THPT', 2023, 'Đang học'),
('HN234510604004', 'Đinh Văn Hạnh', '1987-04-20', 'Nam', 'dinhvanhanh@tnut.com', '834909683', 'KTCN-THPT', 2023, 'Đang học'),
('HN234510604005', 'Nguyễn Thị Mây', '1975-05-23', 'Nữ', 'nguyenthimay@tnut.com', '778542340', 'KTCN-THPT', 2023, 'Bảo lưu'),
('HN234510604006', 'Nguyễn Thị Quỳnh', '2003-08-08', 'Nữ', 'nguyenthiquynh@tnut.com', '358224535', 'KTCN-THPT', 2023, 'Bảo lưu'),
('HN241510604001', 'Lê Hương Thảo', '1987-10-30', 'Nữ', 'lehuongthao@tnut.com', '809781515', 'KTCN-ĐHX', 2024, 'Đang học'),
('HN241510604002', 'Doãn Thị Hồng Điệp', '2001-03-21', 'Nữ', 'doanthihongdiep@tnut.com', '524695861', 'KTCN-ĐHG', 2024, 'Bảo lưu'),
('HN241510604003', 'Nguyễn Thùy Linh', '1998-02-12', 'Nữ', 'nguyenthuylinh@tnut.com', '456175340', 'KTCN-ĐHX', 2024, 'Đang học'),
('HN242510604001', 'Lê Thị Nhạn', '1998-09-30', 'Nữ', 'lethinhann@tnut.com', '326982076', 'KTCN-ĐHX', 2024, 'Đang học'),
('HN242510604002', 'Nguyễn Thị Quỳnh Hoa', '2000-10-29', 'Nữ', 'nguyenthiquynhhoa@tnut.com', '118067673', 'KTCN-CĐX', 2024, 'Bảo lưu'),
('HN242510604003', 'Giáp Văn Nam', '2001-12-09', 'Nam', 'giapvannam@tnut.com', '674408648', 'KTCN-CĐX', 2024, 'Đang học'),
('HN242510604004', 'Nguyễn Văn Chiu', '2000-09-11', 'Nam', 'nguyenvanchiu@tnut.com', '211943915', 'KTCN-CĐĐ', 2024, 'Đang học'),
('HN243510604001', 'Nguyễn Thành Trung', '1981-10-07', 'Nam', 'nguyenthanhtrung@tnut.com', '970364529', 'KTCN-TCĐ', 2024, 'Đang học'),
('HN243510604002', 'Nguyễn Thị Hoa', '1991-07-29', 'Nữ', 'nguyenthihhoa@tnut.com', '106181792', 'KTCN-TCĐ', 2024, 'Đang học'),
('HN243510604003', 'Lê Quang Định', '1995-08-26', 'Nam', 'lequangdinh@tnut.com', '98889958', 'KTCN-TCĐ', 2024, 'Đang học'),
('HN244510604001', 'Nguyễn Văn Đạo', '1984-06-21', 'Nam', 'nguyenvandao@tnut.com', '214096561', 'KTCN-THPT', 2024, 'Đang học'),
('HN244510604002', 'Vũ Thế Giang', '1995-08-20', 'Nam', 'vuthegiang@tnut.com', '887666746', 'KTCN-THPT', 2024, 'Đang học'),
('HN244510604003', 'Đặng Thanh Bình', '1989-05-20', 'Nam', 'dangthanhbinh@tnut.com', '0814520110', 'KTCN-THPT', 2024, 'Bảo lưu'),
('HN244510604004', 'Triệu Thị Thu', '1986-08-08', 'Nữ', 'trieuthithu@tnut.com', '445527694', 'KTCN-THPT', 2024, 'Đang học'),
('HN244510604006', 'Huỳnh Tiến Dũng', '1997-12-29', 'Nam', 'huynhtiendung@tnut.com', '748974528', 'KTCN-THPT', 2024, 'Đang học'),
('SG233510604001', 'Nguyễn Thị Tâm Thoa', '1996-03-26', 'Nữ', 'nguyenthitamthoa@tnut.com', '656156304', 'KTCN-TCĐ', 2023, 'Đang học'),
('SG234510604001', 'Ngô Thị Thu Hồng', '1996-12-15', 'Nữ', 'ngothithuhong@tnut.com', '791200139', 'KTCN-THPT', 2023, 'Đang học'),
('SG242510604001', 'Nguyễn Mạnh Tân', '1997-11-21', 'Nam', 'nguyenmanhtan@tnut.com', '578226102', 'KTCN-CĐG', 2024, 'Đang học'),
('SG243510604001', 'Nguyễn Thị Công Kim Duyên', '2003-03-04', 'Nữ', 'nguyenthicongkimduyen@tnut.com', '206008556', 'KTCN-TCĐ', 2024, 'Bỏ học'),
('SG243510604002', 'Lê Văn Lợi', '1986-10-19', 'Nam', 'levanloi@tnut.com', '725076987', 'KTCN-TCĐ', 2024, 'Đang học'),
('SG244510604001', 'Từ Lữ Quỳnh Trang', '1984-10-06', 'Nữ', 'tuluquynhtrang@tnut.com', '679026841', 'KTCN-THPT', 2024, 'Đang học');

-- --------------------------------------------------------

--
-- Cấu trúc bảng cho bảng `tien_trinh_chuan`
--

CREATE TABLE `tien_trinh_chuan` (
  `ma_ctdt` varchar(20) NOT NULL,
  `ma_mon` varchar(20) NOT NULL,
  `hoc_ky_chuan` int(11) NOT NULL,
  `thu_tu_uu_tien` int(11) DEFAULT NULL,
  `bat_buoc` tinyint(1) DEFAULT 1,
  `nhom_tu_chon` varchar(50) DEFAULT NULL,
  `ghi_chu` varchar(500) DEFAULT NULL,
  `so_mon_phai_chon` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Đang đổ dữ liệu cho bảng `tien_trinh_chuan`
--

INSERT INTO `tien_trinh_chuan` (`ma_ctdt`, `ma_mon`, `hoc_ky_chuan`, `thu_tu_uu_tien`, `bat_buoc`, `nhom_tu_chon`, `ghi_chu`, `so_mon_phai_chon`) VALUES
('KTCN-CĐĐ', 'TXBT001', 1, 1, 1, NULL, 'Kiến thức bổ sung', NULL),
('KTCN-CĐĐ', 'TXBT002', 1, 2, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM0302', 4, 5, 0, 'T? ch?n 1', 'Ch?n 1 trong 2', NULL),
('KTCN-CĐĐ', 'TXFIM0303', 4, 3, 0, 'Tự chọn 1', 'Chọn 1 trong 2', NULL),
('KTCN-CĐĐ', 'TXFIM0318', 5, 3, 0, 'Tự chọn 3', 'Chọn 1 trong 2', NULL),
('KTCN-CĐĐ', 'TXFIM0545', 4, 1, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM205', 1, 3, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM319', 1, 4, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM320', 2, 3, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM352', 3, 1, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM353', 2, 4, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM354', 5, 5, 0, 'Tự chọn 3', 'Chọn 1 trong 2', NULL),
('KTCN-CĐĐ', 'TXFIM356', 3, 2, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM357', 5, 4, 0, 'T? ch?n 2', 'Ch?n 1 trong 2', NULL),
('KTCN-CĐĐ', 'TXFIM371', 3, 4, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM431', 3, 3, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM432', 5, 2, 0, 'Tự chọn 2', 'Chọn 1 trong 2', NULL),
('KTCN-CĐĐ', 'TXFIM434', 2, 1, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM482', 4, 4, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM484', 5, 1, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM485', 5, 4, 1, NULL, 'Đề án kế toán tài chính', NULL),
('KTCN-CĐĐ', 'TXFIM487', 6, 1, 1, NULL, 'Thực tập tốt nghiệp', NULL),
('KTCN-CĐĐ', 'TXFIM488', 6, 2, 1, NULL, 'KLTN hoặc 2 HP thay thế', NULL),
('KTCN-CĐĐ', 'TXFIM538', 2, 2, 1, NULL, '', NULL),
('KTCN-CĐĐ', 'TXFIM539', 4, 2, 1, NULL, 'Đề án kế toán thuế', NULL),
('KTCN-CĐĐ', 'TXFIM616', 6, 3, 0, 'Thay thế KLTN', 'Môn thay thế', NULL),
('KTCN-CĐĐ', 'TXFIM617', 6, 4, 0, 'Thay thế KLTN', 'Môn thay thế', NULL),
('KTCN-CĐG', 'TXBT001', 1, 1, 1, NULL, 'Kiến thức bổ sung', NULL),
('KTCN-CĐG', 'TXBT002', 1, 2, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXELE0205', 2, 2, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM0302', 4, 5, 0, 'Tự chọn 1', 'Chọn 1 trong 2', NULL),
('KTCN-CĐG', 'TXFIM0303', 4, 4, 0, 'Tự chọn 1', 'Chọn 1 trong 2', NULL),
('KTCN-CĐG', 'TXFIM0318', 5, 3, 0, 'Tự chọn 3', 'Chọn 1 trong 2', NULL),
('KTCN-CĐG', 'TXFIM0545', 4, 2, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM204', 1, 3, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM205', 2, 5, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM214', 1, 5, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM319', 2, 4, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM320', 3, 2, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM330', 1, 4, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM334', 5, 4, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM353', 3, 3, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM354', 5, 7, 0, 'Tự chọn 3', 'Chọn 1 trong 2', NULL),
('KTCN-CĐG', 'TXFIM356', 3, 4, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM357', 5, 6, 0, 'Tự chọn 2', 'Chọn 1 trong 2', NULL),
('KTCN-CĐG', 'TXFIM371', 2, 3, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM431', 4, 1, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM432', 5, 2, 0, 'Tự chọn 2', 'Chọn 1 trong 2', NULL),
('KTCN-CĐG', 'TXFIM434', 2, 1, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM482', 4, 3, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM484', 5, 1, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM485', 5, 5, 1, NULL, 'Đề án kế toán tài chính', NULL),
('KTCN-CĐG', 'TXFIM487', 6, 1, 1, NULL, 'Thực tập tốt nghiệp', NULL),
('KTCN-CĐG', 'TXFIM488', 6, 2, 1, NULL, 'KLTN hoặc 2 HP thay thế', NULL),
('KTCN-CĐG', 'TXFIM538', 3, 1, 1, NULL, '', NULL),
('KTCN-CĐG', 'TXFIM539', 4, 5, 1, NULL, 'Đề án kế toán thuế', NULL),
('KTCN-CĐG', 'TXFIM616', 6, 3, 0, 'Thay thế KLTN', 'Môn thay thế', NULL),
('KTCN-CĐG', 'TXFIM617', 6, 4, 0, 'Thay thế KLTN', 'Môn thay thế', NULL),
('KTCN-CĐX', 'TXBT001', 1, 1, 1, NULL, 'Kiến thức bổ sung', NULL),
('KTCN-CĐX', 'TXBT002', 1, 2, 1, NULL, '', NULL),
('KTCN-CĐX', 'TXELE0205', 2, 4, 1, NULL, '', NULL),
('KTCN-CĐX', 'TXFIM0101', 1, 5, 0, 'Bổ trợ tự chọn', 'Chọn 2 trong 3', NULL),
('KTCN-CĐX', 'TXFIM0102', 1, 6, 0, 'Bổ trợ tự chọn', 'Chọn 2 trong 3', NULL),
('KTCN-CĐX', 'TXFIM0103', 1, 7, 0, 'Bổ trợ tự chọn', 'Chọn 2 trong 3', NULL),
('KTCN-CĐX', 'TXFIM0302', 5, 5, 0, 'Tự chọn 1', 'Chọn 1 trong 2', NULL),
('KTCN-CĐX', 'TXFIM0303', 5, 4, 0, 'Tự chọn 1', 'Chọn 1 trong 2', NULL),
('KTCN-CĐX', 'TXFIM0308', 3, 5, 1, NULL, 'Đề án Kinh tế học', NULL),
('KTCN-CĐX', 'TXFIM0318', 6, 3, 0, 'Tự chọn 3', 'Chọn 1 trong 2', NULL),
('KTCN-CĐX', 'TXFIM0388', 4, 4, 1, NULL, 'TTCS ngành', NULL),
('KTCN-C�