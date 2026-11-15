-- 2026-11-15: we have no gaming edits. Both real videos are IRL / talking-head edits
-- (a talking-head unboxing and a challenge-video intro), so they move to the new 'irl' type.
-- Run once, after the site code that knows 'irl' is live (data.js reads the old types as 'irl' until then).
alter type public.video_type add value if not exists 'irl';
-- (new enum values can't be used in the same transaction they're added in; run the update separately)
update public.projects set category = 'irl'
 where id in ('8dc94796-996b-404b-9af6-9a5c11a4159a',   -- Minecraft plush unboxing (was gaming)
              'bbc1469e-6edd-426d-960e-8ea89f4be69b');  -- Daisy Sue: 24-hour food challenge (was animation)
