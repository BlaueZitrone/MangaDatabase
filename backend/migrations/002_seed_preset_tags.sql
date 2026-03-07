-- Seed data: Preset tag categories and tags

-- ============================================
-- Categories
-- ============================================
INSERT INTO preset_tag_categories (name, display_name_en, display_name_zh, selection_mode) VALUES
    ('genre', 'Genre', '题材', 'multi'),
    ('setting', 'Setting', '时空背景', 'multi'),
    ('art_style', 'Art Style', '画风', 'multi'),
    ('color', 'Color', '颜色', 'single'),
    ('audience', 'Audience', '受众', 'single'),
    ('original_language', 'Original Language', '原作语言', 'single');

-- ============================================
-- Genre tags
-- ============================================
INSERT INTO preset_tags (category_id, name, display_name_en, display_name_zh) VALUES
    (1, 'action', 'Action', '动作'),
    (1, 'adventure', 'Adventure', '冒险'),
    (1, 'romance', 'Romance', '恋爱'),
    (1, 'comedy', 'Comedy', '喜剧'),
    (1, 'drama', 'Drama', '剧情'),
    (1, 'fantasy', 'Fantasy', '奇幻'),
    (1, 'sci_fi', 'Sci-Fi', '科幻'),
    (1, 'horror', 'Horror', '恐怖'),
    (1, 'mystery', 'Mystery', '悬疑'),
    (1, 'thriller', 'Thriller', '惊悚'),
    (1, 'slice_of_life', 'Slice of Life', '日常'),
    (1, 'sports', 'Sports', '体育'),
    (1, 'psychological', 'Psychological', '心理'),
    (1, 'historical', 'Historical', '历史'),
    (1, 'mecha', 'Mecha', '机甲'),
    (1, 'supernatural', 'Supernatural', '超自然'),
    (1, 'music', 'Music', '音乐'),
    (1, 'food', 'Food', '美食'),
    (1, 'isekai', 'Isekai', '异世界');

-- ============================================
-- Setting tags
-- ============================================
INSERT INTO preset_tags (category_id, name, display_name_en, display_name_zh) VALUES
    (2, 'modern', 'Modern', '现代'),
    (2, 'ancient', 'Ancient', '古代'),
    (2, 'future', 'Future', '未来'),
    (2, 'other_world', 'Other World', '异世界'),
    (2, 'post_apocalyptic', 'Post-apocalyptic', '末日后'),
    (2, 'school', 'School', '校园'),
    (2, 'urban', 'Urban', '都市'),
    (2, 'rural', 'Rural', '乡村'),
    (2, 'space', 'Space', '太空'),
    (2, 'medieval', 'Medieval', '中世纪');

-- ============================================
-- Art Style tags
-- ============================================
INSERT INTO preset_tags (category_id, name, display_name_en, display_name_zh) VALUES
    (3, 'shonen', 'Shōnen', '少年'),
    (3, 'shojo', 'Shōjo', '少女'),
    (3, 'seinen', 'Seinen', '青年'),
    (3, 'josei', 'Josei', '女性'),
    (3, 'realistic', 'Realistic', '写实'),
    (3, 'chibi', 'Chibi', 'Q版'),
    (3, 'minimalist', 'Minimalist', '极简'),
    (3, 'manhwa', 'Manhwa Style', '韩漫风格'),
    (3, 'manhua', 'Manhua Style', '国漫风格');

-- ============================================
-- Color tags
-- ============================================
INSERT INTO preset_tags (category_id, name, display_name_en, display_name_zh) VALUES
    (4, 'color', 'Full Color', '彩色'),
    (4, 'black_white', 'Black & White', '黑白'),
    (4, 'partial_color', 'Partial Color', '部分彩色');

-- ============================================
-- Audience tags
-- ============================================
INSERT INTO preset_tags (category_id, name, display_name_en, display_name_zh) VALUES
    (5, 'all_ages', 'All Ages', '全年龄'),
    (5, 'teen', 'Teen (13+)', '青少年'),
    (5, 'mature', 'Mature (17+)', '成熟向'),
    (5, 'adult', 'Adult (18+)', '成人向');

-- ============================================
-- Original Language tags
-- ============================================
INSERT INTO preset_tags (category_id, name, display_name_en, display_name_zh) VALUES
    (6, 'ja', 'Japanese', '日语'),
    (6, 'ko', 'Korean', '韩语'),
    (6, 'zh', 'Chinese', '中文'),
    (6, 'en', 'English', '英语'),
    (6, 'other', 'Other', '其他');
