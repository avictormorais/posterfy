export function exportPosterJson(posterData) {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(posterData, null, 2));
    let album = posterData.albumName || "Posterfy";
    album = String(album).replace(/[^a-zA-Z0-9-_ ]/g, "").replace(/\s+/g, "-");
    const fileName = `Posterfy-${album}.json`;
    const link = document.createElement('a');
    link.href = dataStr;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}


const MAX_IMPORT_BYTES = 1024 * 1024;
const NUMBER_FIELDS = new Set([
    'titleSize', 'artistsSize', 'tracksSize', 'marginTop', 'marginSide', 'marginCover',
    'marginBackground', 'coverZoom', 'coverHorizontalPosition', 'coverVerticalPosition',
    'coverBlur', 'signatureHorizontalPosition', 'signatureVerticalPosition', 'signatureScale'
]);
const ARRAY_FIELDS = new Set(['trackDurations']);
const STRING_FIELDS = new Set([
    'albumName', 'artistsName', 'titleRelease', 'rawReleaseDate', 'releaseDate', 'titleRuntime',
    'runtime', 'backgroundColor', 'textColor', 'tracklist', 'color1', 'color2', 'color3',
    'albumCover', 'uncompressedAlbumCover', 'customFont', 'spotifyArtistId', 'albumID'
]);

const validatePosterJson = (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid poster JSON');
    for (const [key, field] of Object.entries(value)) {
        if (NUMBER_FIELDS.has(key) && (!Number.isFinite(Number(field)) || Math.abs(Number(field)) > 100000)) {
            throw new Error(`Invalid ${key}`);
        }
        if (STRING_FIELDS.has(key) && typeof field !== 'string') throw new Error(`Invalid ${key}`);
        if (ARRAY_FIELDS.has(key) && (!Array.isArray(field) || field.length > 500 || field.some(item => !Number.isFinite(Number(item))))) {
            throw new Error(`Invalid ${key}`);
        }
        if (['useWatermark', 'useFade', 'showTracklist', 'showArtistSignature', 'useUncompressed', 'userAdjustedTitleSize', 'initialTitleSizeSet', 'userAdjustedTracksSize', 'initialTracksSizeSet'].includes(key) && typeof field !== 'boolean') {
            throw new Error(`Invalid ${key}`);
        }
    }
    return value;
};

export function importPosterJson(onImport, onError = () => {}) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.style.display = 'none';
    input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > MAX_IMPORT_BYTES || (file.type && !['application/json', 'text/json', ''].includes(file.type))) {
            onError(new Error('Invalid poster JSON file'));
            return;
        }
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const json = validatePosterJson(JSON.parse(evt.target.result));
                onImport(json);
            } catch (error) { onError(error); }
        };
        reader.onerror = () => onError(new Error('Unable to read poster JSON'));
        reader.readAsText(file);
    };
    document.body.appendChild(input);
    input.click();
    setTimeout(() => document.body.removeChild(input), 1000);
}
