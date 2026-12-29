/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import Album from "./Common/Album";
import LoadingDiv from "./Common/LoadingDiv";
import { useTranslation } from "react-i18next";
import Empty from "./svgs/Others/Empty";

const Container = styled.div`
    width: 81%;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    margin: 0 auto;
    padding: 0;
    box-sizing: border-box;
    gap: 20px;
    justify-content: center;
    justify-items: center;

    @media (max-width: 650px) {
        display: flex;
        overflow-x: scroll;
        gap: 15px;
        flex-direction: column;
        width: 89%;
    }

    @media (max-width: 650px) {
        overflow-x: visible;
        align-items: stretch;
    }
`;

const LoadMoreButton = styled.button`
    width: 81%;
    margin: 20px auto;
    padding: 8px 17px;
    background-color: var(--AccentColor);
    color: var(--backgroundColor);
    border: none;
    border-radius: 25px;
    font-size: 16px;
    font-weight: bold;
    cursor: pointer;
    transition: background-color 0.3s ease;
    display: block;
    background-color: var(--textColor);

    &:hover {
        background-color: var(--AccentColor);
    }

    &:disabled {
        background-color: #666;
        cursor: not-allowed;
    }

    @media (max-width: 650px) {
        width: 89%;
    }

    @media (max-width: 768px) {
        min-height: 44px;
    }
`;

const EmptyContainer = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    margin-top: 40px;
`;

const EmptyText = styled.p`
    font-size: 1em;
    font-weight: 600;
    opacity: 0.5;
    color: var(--textColor);
    margin: 0;
    margin-top: 20px;

    @media (max-width: 768px) {
        text-align: center;
        padding-inline: 20px;
    }
`;

const PaginationContainer = styled.div`
    width: 30%;
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-top: 20px;
    margin-inline: auto;
    opacity: ${props => props.$visible ? 1 : 0};
    transform: translateY(${props => props.$visible ? '0' : '10px'});
    transition: opacity 0.6s cubic-bezier(0.4, 0, 0.2, 1), 
                transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);

    @media (max-width: 768px) {
        width: 90%;
    }
`;

function Grid({ query, onclick }) {
    const { t } = useTranslation();
    const [albums, setAlbums] = useState([]);
    const [token, setToken] = useState('');
    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(true);
    const [loading, setLoading] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [previousAlbumsCount, setPreviousAlbumsCount] = useState(0);
    const [showButton, setShowButton] = useState(false);
    const [hasRequestedOnce, setHasRequestedOnce] = useState(false);
    const requestIdRef = useRef(0);
    const timerRef = useRef(null);
    const loadMoreControllerRef = useRef(null);
    const limit = 10;

    useEffect(() => {
        const controller = new AbortController();
        const fetchAccessToken = async () => {
            try {
                const clientId = import.meta.env.VITE_SPOTIFY_CLIENT_ID;
                const clientSecret = import.meta.env.VITE_SPOTIFY_CLIENT_SECRET;
                const response = await fetch('https://accounts.spotify.com/api/token', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                        Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`
                    },
                    body: 'grant_type=client_credentials',
                    signal: controller.signal
                });
                if (!response.ok) throw new Error('Spotify token request failed');
                const data = await response.json();
                if (!controller.signal.aborted) setToken(data.access_token || '');
            } catch (error) {
                if (error.name !== 'AbortError') console.error(error);
            }
        };
        fetchAccessToken();
        return () => controller.abort();
    }, []);

    useEffect(() => {
        if (!token) return undefined;
        const controller = new AbortController();
        const requestId = ++requestIdRef.current;
        setAlbums([]);
        setOffset(0);
        setHasMore(true);
        setPreviousAlbumsCount(0);
        setLoadingMore(false);
        setShowButton(false);
        setHasRequestedOnce(false);
        setLoading(true);

        const year = new Date().getFullYear();
        const searchQuery = query || `tag:new year:${year}`;
        fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(searchQuery)}&type=album&limit=${limit}&offset=0`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
        })
            .then(async response => {
                if (!response.ok) throw new Error(`Spotify search failed (${response.status})`);
                return response.json();
            })
                .then(data => {
                    if (requestId !== requestIdRef.current) return;
                    const items = (data.albums?.items || []).filter(Boolean);
                    const mapped = items.map(album => ({
                        id: album.id,
                        title: album.name,
                        artist: album.artists?.map(artist => artist.name).join(', '),
                        cover: album.images?.[0]?.url,
                        year: album.release_date ? album.release_date.split('-')[0] : 'N/A',
                        tracksNum: album.total_tracks || 'N/A'
                    }));
                    setAlbums(mapped);
                    setHasMore(mapped.length > 0 && mapped.length < (data.albums?.total || 0));
                    setHasRequestedOnce(true);
                    timerRef.current = setTimeout(() => setShowButton(true), Math.max(0, (mapped.length - 1) * 80 + 800));
                })
                .catch(error => { if (error.name !== 'AbortError' && requestId === requestIdRef.current) console.error(error); })
                .finally(() => { if (requestId === requestIdRef.current) setLoading(false); });
        return () => {
            controller.abort();
            loadMoreControllerRef.current?.abort();
            clearTimeout(timerRef.current);
        };
    }, [query, token]);

    const loadMoreAlbums = async () => {
        if (loading || loadingMore || !hasMore) return;
        const nextOffset = offset + limit;
        const requestId = ++requestIdRef.current;
        const controller = new AbortController();
        loadMoreControllerRef.current?.abort();
        loadMoreControllerRef.current = controller;
        setLoadingMore(true);
        setShowButton(false);
        try {
            const year = new Date().getFullYear();
            const searchQuery = query || `tag:new year:${year}`;
            const response = await fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(searchQuery)}&type=album&limit=${limit}&offset=${nextOffset}`, {
                headers: { Authorization: `Bearer ${token}` },
                signal: controller.signal
            });
            if (!response.ok) throw new Error(`Spotify search failed (${response.status})`);
            const data = await response.json();
            if (requestId !== requestIdRef.current) return;
            const items = (data.albums?.items || []).filter(Boolean);
            const mapped = items.map(album => ({
                id: album.id,
                title: album.name,
                artist: album.artists?.map(artist => artist.name).join(', '),
                cover: album.images?.[0]?.url,
                year: album.release_date ? album.release_date.split('-')[0] : 'N/A',
                tracksNum: album.total_tracks || 'N/A'
            }));
            setPreviousAlbumsCount(albums.length);
            setAlbums(previous => {
                const known = new Set(previous.map(album => album.id));
                return [...previous, ...mapped.filter(album => !known.has(album.id))];
            });
            setOffset(nextOffset);
            setHasMore(nextOffset + mapped.length < (data.albums?.total || 0) && mapped.length > 0);
            timerRef.current = setTimeout(() => setShowButton(true), Math.max(0, (mapped.length - 1) * 80 + 800));
        } catch (error) {
            if (error.name !== 'AbortError') console.error(error);
        } finally {
            if (requestId === requestIdRef.current) setLoadingMore(false);
        }
    };

    return (
        <>
            {loading && albums.length === 0 ? <LoadingDiv /> : !loading && albums.length === 0 && hasRequestedOnce ? (
                <EmptyContainer><Empty width={220} /><EmptyText>{t('NoResults')}</EmptyText></EmptyContainer>
            ) : <>
                <Container>{albums.map((album, index) => <Album key={album.id} onClick={() => onclick(album.id)} cover={album.cover} title={album.title} artist={album.artist} tracksNum={album.tracksNum} year={album.year} id={album.id} animationDelay={(index >= previousAlbumsCount ? index - previousAlbumsCount : index) * 80} />)}</Container>
                {hasMore && <PaginationContainer $visible={showButton}><LoadMoreButton onClick={loadMoreAlbums} disabled={loadingMore}>{loadingMore ? t('LoadingMore') : t('LoadMore')}</LoadMoreButton></PaginationContainer>}
            </>}
        </>
    );
}

export default Grid;
