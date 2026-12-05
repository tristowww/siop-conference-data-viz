-- One input row per collected program record, with existing AI and theme classifications.
WITH yearly_counts AS (
    SELECT conference_year AS year,
           COUNT(*) AS total_records,
           SUM(is_ai_related) AS ai_records
    FROM sessions
    GROUP BY conference_year
),
yearly_shares AS (
    SELECT *, 1.0 * ai_records / total_records AS ai_share
    FROM yearly_counts
),
yearly_comparison AS (
    SELECT *,
           LAG(year) OVER (ORDER BY year) AS previous_year,
           100 * (ai_share - LAG(ai_share) OVER (ORDER BY year)) AS change_pp
    FROM yearly_shares
),
theme_counts AS (
    SELECT conference_year AS year, theme, COUNT(*) AS records
    FROM sessions
    WHERE is_ai_related = 1 AND theme <> ''
    GROUP BY conference_year, theme
),
ranked_themes AS (
    SELECT *, ROW_NUMBER() OVER (
        PARTITION BY year
        ORDER BY records DESC, theme COLLATE NOCASE
    ) AS theme_rank
    FROM theme_counts
),
featured_titles (year, theme, title) AS (
    VALUES
        (2022, 'Education, methods, and research tools', 'Natural Language Processing With R and Python'),
        (2026, 'Leadership, culture, and teams', 'AI in Leadership: Impacts on Employee Performance and Well-Being'),
        (2026, 'Learning, coaching, and development', 'AI Agents at Work: Evidence on Learning, Coaching and Socioemotional Support'),
        (2026, 'Assessment automation', 'Advancing the Science and Practice of Situational Judgment Tests With AI')
),
ranked_examples AS (
    SELECT s.conference_year AS year, s.theme, s.title,
           ROW_NUMBER() OVER (
               PARTITION BY s.conference_year, s.theme
               ORDER BY f.title IS NOT NULL DESC,
                        INSTR(s.title, '�') = 0 DESC,
                        s.has_visible_ai_signal DESC,
                        s.title COLLATE NOCASE, s.title
           ) AS example_rank
    FROM sessions AS s
    LEFT JOIN featured_titles AS f
      ON f.year = s.conference_year AND f.theme = s.theme AND s.title LIKE f.title || '%'
    WHERE s.is_ai_related = 1 AND s.theme <> '' AND s.title <> ''
)
SELECT y.year, y.total_records, y.ai_records, y.ai_share, y.previous_year, y.change_pp,
       t.theme_rank, t.theme, t.records AS theme_records, e.title AS example_title
FROM yearly_comparison AS y
LEFT JOIN ranked_themes AS t ON t.year = y.year AND t.theme_rank <= 3
LEFT JOIN ranked_examples AS e ON e.year = t.year AND e.theme = t.theme AND e.example_rank = 1
ORDER BY y.year, t.theme_rank;
