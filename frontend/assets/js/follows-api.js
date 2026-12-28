(() => {
    if (window.FollowsApi) return;

    const API_ORIGIN = (
        window.resolveApiOrigin
            ? window.resolveApiOrigin()
            : (window.API_ORIGIN || (['localhost', '127.0.0.1'].includes(window.location.hostname)
                ? 'http://localhost:3000'
                : 'https://api.mikhangduong.id.vn'))
    ).replace(/\/+$/, '');

    const inFlightToggles = new Map();

    function getAuthHeaders(extra = {}) {
        const headers = { ...extra };
        const token =
            window.AuthSession?.getToken?.() ||
            (localStorage.getItem('auth_token') || '').trim();
        if (token && !headers.Authorization) {
            headers.Authorization = `Bearer ${token}`;
        }
        return headers;
    }

    async function requestFollow(path, options = {}) {
        const normalized = path.startsWith('/') ? path : `/${path}`;
        const apiPath = normalized.startsWith('/api/') ? normalized : `/api${normalized}`;
        const url = `${API_ORIGIN}${apiPath}`;
        const init = {
            cache: 'no-store',
            credentials: 'include',
            ...options,
            headers: getAuthHeaders(options.headers || {})
        };

        if (typeof window.AuthSession?.authFetch === 'function') {
            return window.AuthSession.authFetch(url, init);
        }
        return fetch(url, init);
    }

    function normalizeStats(raw) {
        const src = raw?.data && typeof raw.data === 'object' ? raw.data : (raw || {});
        return {
            ...src,
            followers_count: Number(src.followers_count ?? src.followersCount ?? 0),
            following_count: Number(src.following_count ?? src.followingCount ?? 0),
            is_following: Boolean(src.is_following ?? src.isFollowing ?? false)
        };
    }

    async function getStats(authorId) {
        const res = await requestFollow(`/follows/${encodeURIComponent(authorId)}/stats`, {
            method: 'GET'
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.success === false) {
            throw new Error(data.message || `HTTP ${res.status}`);
        }
        return normalizeStats(data);
    }

    async function getBatchStats(authorIds = []) {
        const ids = Array.from(new Set((authorIds || []).map(String).filter(Boolean)));
        const map = new Map();
        if (ids.length === 0) return map;

        const res = await requestFollow(`/follows/stats?ids=${encodeURIComponent(ids.join(','))}`, {
            method: 'GET'
        });
        if (res.status === 404) {
            return map;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.success === false) {
            return map;
        }

        const rows = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
        for (const row of rows) {
            const normalized = normalizeStats(row);
            if (row?.user_id != null) map.set(String(row.user_id), normalized);
            else if (row?.id != null) map.set(String(row.id), normalized);
        }
        return map;
    }

    async function getFollowers(userId) {
        const res = await requestFollow(`/follows/${encodeURIComponent(userId)}/followers`, {
            method: 'GET'
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.success === false) {
            throw new Error(data.message || `HTTP ${res.status}`);
        }
        return data;
    }

    async function getFollowing(userId) {
        const res = await requestFollow(`/follows/${encodeURIComponent(userId)}/following`, {
            method: 'GET'
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.success === false) {
            throw new Error(data.message || `HTTP ${res.status}`);
        }
        return data;
    }

    async function toggle(authorId) {
        const key = String(authorId);
        if (inFlightToggles.has(key)) {
            return inFlightToggles.get(key);
        }

        const token =
            window.AuthSession?.getToken?.() ||
            (localStorage.getItem('auth_token') || '').trim();
        if (!token) {
            window.Layout?.openAuthModal?.();
            throw new Error('Vui lòng đăng nhập để theo dõi người dùng.');
        }

        const promise = (async () => {
            try {
                const res = await requestFollow(`/follows/${encodeURIComponent(key)}/toggle`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' }
                });
                const payload = await res.json().catch(() => ({}));

                if (res.status === 401 || res.status === 403) {
                    window.Layout?.openAuthModal?.();
                    throw new Error(payload.message || 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
                }
                if (!res.ok || payload?.success === false) {
                    throw new Error(payload.message || `HTTP ${res.status}`);
                }

                const stats = normalizeStats(payload);
                const following = Boolean(
                    payload?.following ??
                    stats.is_following ??
                    false
                );

                return {
                    ...stats,
                    following,
                    is_following: following,
                    message: payload?.message || '',
                    data: stats
                };
            } finally {
                inFlightToggles.delete(key);
            }
        })();

        inFlightToggles.set(key, promise);
        return promise;
    }

    window.FollowsApi = {
        getStats,
        getBatchStats,
        getFollowers,
        getFollowing,
        toggle
    };
})();
