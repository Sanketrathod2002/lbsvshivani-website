const defaultSchoolVideos = [
  { id: "Tun-N4IdMkY", title: "School Premises Tour | Lal Bahadur Shastri Vidyalaya & Junior College, Shivani Rasulapur" },
  { id: "Z0Qf9h33RsU", title: "A View from Above | Palanquin and Student Lines" },
  { id: "UqmCOyUFoPY", title: "Alongside the Palanquin Bearers | LBSV School Procession" },
  { id: "am0Ezh1zBug", title: "The Decorated Palanquin Crosses the School Courtyard | LBSV Shivani Rasulapur" }
];

function renderYoutubePanels(videos) {
    document.querySelectorAll('[data-youtube-panel]').forEach(panel => {
        panel.replaceChildren();
        const screen = document.createElement('div');
        screen.className = 'youtube-screen';
        const list = document.createElement('div');
        list.className = 'youtube-list';

        function selectVideo(video) {
            screen.replaceChildren();
            list.querySelectorAll('button').forEach(btn => {
                btn.setAttribute('aria-pressed', String(btn.dataset.id === video.id));
            });
            const play = document.createElement('button');
            play.className = 'youtube-poster';
            play.type = 'button';
            play.setAttribute('aria-label', 'Play ' + video.title);
            const poster = document.createElement('img');
            poster.src = 'https://i.ytimg.com/vi/' + encodeURIComponent(video.id) + '/hqdefault.jpg';
            poster.alt = video.title;
            const label = document.createElement('span');
            label.textContent = '▶  Play video';
            play.append(poster, label);
            play.addEventListener('click', () => {
                const frame = document.createElement('iframe');
                frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(video.id) + '?autoplay=1&playsinline=1';
                frame.title = video.title;
                frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
                frame.allowFullscreen = true;
                frame.referrerPolicy = 'strict-origin-when-cross-origin';
                play.replaceWith(frame);
            }, { once: true });

            const heading = document.createElement('h3');
            heading.textContent = video.title;
            const link = document.createElement('a');
            link.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(video.id);
            link.textContent = 'Watch on YouTube ↗';
            link.target = '_blank';
            link.rel = 'noopener';
            screen.append(play, heading, link);
        }

        videos.forEach(video => {
            if (!video || !video.id) return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.id = video.id;
            const thumb = document.createElement('img');
            thumb.src = 'https://i.ytimg.com/vi/' + encodeURIComponent(video.id) + '/default.jpg';
            thumb.alt = '';
            thumb.loading = 'lazy';
            const title = document.createElement('span');
            title.textContent = video.title;
            btn.append(thumb, title);
            btn.addEventListener('click', () => selectVideo(video));
            list.append(btn);
        });

        panel.append(screen, list);
        if (videos.length) selectVideo(videos[0]);
    });
}

// Render built-in videos immediately, then append any admin-added videos from Google Sheet
renderYoutubePanels(defaultSchoolVideos);

if (window.LBSV_API_URL) {
    fetch(window.LBSV_API_URL + '?action=videos')
        .then(r => r.json())
        .then(data => {
            if (!data || !Array.isArray(data.videos) || !data.videos.length) return;
            const seen = new Set();
            const merged = [];
            data.videos.concat(defaultSchoolVideos).forEach(v => {
                if (v && v.id && !seen.has(v.id)) {
                    seen.add(v.id);
                    merged.push({ id: String(v.id), title: String(v.title || 'LBSV Video') });
                }
            });
            renderYoutubePanels(merged);
        })
        .catch(() => {});
}
