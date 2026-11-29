
import { useEffect, useState } from "react";
import {
    getScheduledVideos,
    updateScheduledVideo,
    deleteScheduledVideo,
    uploadScheduledThumbnail,
    getScheduledThumbnailUrl,
} from "./api";

function ScheduledVideosPage() {
    const [scheduledVideos, setScheduledVideos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [editingVideo, setEditingVideo] = useState(null);
    const [editDate, setEditDate] = useState("");
    const [editTitle, setEditTitle] = useState("");
    const [editDescription, setEditDescription] = useState("");
    const [editTags, setEditTags] = useState("");
    const [editVisibility, setEditVisibility] = useState("private");
    const [savingEdit, setSavingEdit] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [selectedThumbnail, setSelectedThumbnail] = useState(null);
    const [thumbnailPreview, setThumbnailPreview] = useState("");
    const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
    const [thumbnailMessage, setThumbnailMessage] = useState("");

    useEffect(() => {
        if (!selectedThumbnail) {
            setThumbnailPreview("");
            return;
        }

        const previewUrl = URL.createObjectURL(selectedThumbnail);
        setThumbnailPreview(previewUrl);

        return () => URL.revokeObjectURL(previewUrl);
    }, [selectedThumbnail]);

    async function loadScheduledVideos() {
        try {
            setLoading(true);
            setError("");

            const data = await getScheduledVideos();
            setScheduledVideos(data.scheduled_videos || []);
        } catch (err) {
            setError(err.message || "Failed to load scheduled videos.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadScheduledVideos();
    }, []);

    const publishedCount = scheduledVideos.filter(
        (video) => video.status === "published"
    ).length;

    const scheduledCount = scheduledVideos.filter(
        (video) => video.status === "scheduled"
    ).length;

    function formatDate(dateString) {
        return new Date(dateString).toLocaleString([], {
            dateStyle: "medium",
            timeStyle: "short",
        });
    }

    async function handleUpdateSchedule() {
        if (!editingVideo) return;

        if (!editTitle.trim()) {
            setError("Please enter a video title.");
            return;
        }

        if (!editDate) {
            setError("Please select a publishing date and time.");
            return;
        }

        const scheduledAt = new Date(editDate);

        if (Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) {
            setError("Please select a valid future date and time.");
            return;
        }

        try {
            setSavingEdit(true);
            setError("");

            await updateScheduledVideo(editingVideo.id, {
                scheduled_at: scheduledAt.toISOString(),
                title: editTitle.trim(),
                description: editDescription,
                tags: editTags
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter(Boolean),
                visibility: editVisibility,
            });

            setEditingVideo(null);
            await loadScheduledVideos();
        } catch (err) {
            setError(err.message || "Failed to update schedule.");
        } finally {
            setSavingEdit(false);
        }
    }

    async function handleDeleteSchedule(scheduleId) {
        const confirmed = window.confirm(
            "Are you sure you want to cancel this scheduled video?"
        );

        if (!confirmed) return;

        try {
            setDeletingId(scheduleId);
            setError("");

            await deleteScheduledVideo(scheduleId);
            await loadScheduledVideos();
        } catch (err) {
            setError(err.message || "Failed to cancel schedule.");
        } finally {
            setDeletingId(null);
        }
    }

    const handleThumbnailUpload = async () => {
        if (!editingVideo || !selectedThumbnail) {
            setThumbnailMessage("Please select a thumbnail first.");
            return;
        }

        if (!["image/jpeg", "image/png"].includes(selectedThumbnail.type)) {
            setThumbnailMessage("Only JPEG and PNG images are allowed.");
            return;
        }

        if (selectedThumbnail.size > 2 * 1024 * 1024) {
            setThumbnailMessage("Image size must not exceed 2 MB.");
            return;
        }

        try {
            setUploadingThumbnail(true);
            setThumbnailMessage("");

            const response = await uploadScheduledThumbnail(
                editingVideo.id,
                selectedThumbnail
            );

            setScheduledVideos((previousVideos) =>
                previousVideos.map((video) =>
                    video.id === editingVideo.id
                        ? {
                            ...video,
                            thumbnail_storage_key: response.thumbnail_storage_key,
                            thumbnail_content_type: response.thumbnail_content_type,
                        }
                        : video
                )
            );

            setEditingVideo((previousVideo) => ({
                ...previousVideo,
                thumbnail_storage_key: response.thumbnail_storage_key,
                thumbnail_content_type: response.thumbnail_content_type,
            }));

            setSelectedThumbnail(null);
            setThumbnailMessage("Thumbnail uploaded successfully!");
        } catch (err) {
            setThumbnailMessage(err.message || "Thumbnail upload failed.");
        } finally {
            setUploadingThumbnail(false);
        }
    };

    return (
        <div className="scheduled-page">
            <div className="scheduled-heading">
                <div>
                    <span className="scheduled-eyebrow">CONTENT MANAGEMENT</span>
                    <h1>Scheduled Videos</h1>
                    <p>Manage your upcoming and published YouTube content.</p>
                </div>

                <button className="scheduled-refresh" onClick={loadScheduledVideos}>
                    ↻ Refresh
                </button>
            </div>

            {!loading && !error && (
                <div className="scheduled-stats">
                    <div className="scheduled-stat-card">
                        <div className="scheduled-stat-icon total-icon">▣</div>
                        <div>
                            <span>Total Videos</span>
                            <h2>{scheduledVideos.length}</h2>
                        </div>
                    </div>

                    <div className="scheduled-stat-card">
                        <div className="scheduled-stat-icon pending-icon">◷</div>
                        <div>
                            <span>Scheduled</span>
                            <h2>{scheduledCount}</h2>
                        </div>
                    </div>

                    <div className="scheduled-stat-card">
                        <div className="scheduled-stat-icon published-icon">✓</div>
                        <div>
                            <span>Published</span>
                            <h2>{publishedCount}</h2>
                        </div>
                    </div>
                </div>
            )}

            <div className="scheduled-section-heading">
                <div>
                    <h2>Your Video Queue</h2>
                    <p>Track the status of each video.</p>
                </div>
                <span className="scheduled-count">
                    {scheduledVideos.length} videos
                </span>
            </div>

            {editingVideo && (
                <div
                    className="scheduled-modal-backdrop"
                    onClick={() => setEditingVideo(null)}
                >
                    <div
                        className="panel project-form scheduled-edit-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <h2>Edit Scheduled Video</h2>

                        <p>Editing: {editingVideo.title}</p>

                        <label>Publishing Date and Time</label>
                        <input
                            type="datetime-local"
                            value={editDate}
                            min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
                                .toISOString()
                                .slice(0, 16)}
                            onChange={(event) => setEditDate(event.target.value)}
                        />

                        <label>YouTube Title</label>
                        <input
                            type="text"
                            value={editTitle}
                            maxLength={255}
                            onChange={(event) => setEditTitle(event.target.value)}
                        />

                        <label>Description</label>
                        <textarea
                            rows={4}
                            value={editDescription}
                            onChange={(event) => setEditDescription(event.target.value)}
                        />

                        <label>Tags (separated by commas)</label>
                        <input
                            type="text"
                            value={editTags}
                            onChange={(event) => setEditTags(event.target.value)}
                        />

                        <label>Visibility</label>
                        <select
                            value={editVisibility}
                            onChange={(event) => setEditVisibility(event.target.value)}
                        >
                            <option value="private">Private</option>
                            <option value="unlisted">Unlisted</option>
                            <option value="public">Public</option>
                        </select>

                        <div className="form-group">
                            <label>Custom YouTube Thumbnail</label>

                            {editingVideo.thumbnail_storage_key && (
                                <div style={{ marginTop: "12px" }}>
                                    <p>A thumbnail is already uploaded:</p>

                                    <img
                                        src={getScheduledThumbnailUrl(editingVideo.id)}
                                        alt="Previously uploaded YouTube thumbnail"
                                        style={{
                                            width: "100%",
                                            maxWidth: "320px",
                                            borderRadius: "8px",
                                            objectFit: "cover",
                                            marginBottom: "12px",
                                        }}
                                    />

                                    <p>Select another image if you want to replace it.</p>
                                </div>
                            )}

                            <input
                                type="file"
                                accept="image/jpeg,image/png"
                                onChange={(e) => {
                                    setSelectedThumbnail(e.target.files[0] || null);
                                    setThumbnailMessage("");
                                }}
                            />

                            {thumbnailPreview && (
                                <div style={{ marginTop: "12px" }}>
                                    <p>Thumbnail Preview:</p>
                                    <img
                                        src={thumbnailPreview}
                                        alt="Thumbnail preview"
                                        style={{
                                            width: "100%",
                                            maxWidth: "320px",
                                            borderRadius: "8px",
                                            objectFit: "cover",
                                        }}
                                    />
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={handleThumbnailUpload}
                                disabled={!selectedThumbnail || uploadingThumbnail}
                            >
                                {uploadingThumbnail ? "Uploading..." : "Upload Thumbnail"}
                            </button>

                            {thumbnailMessage && (
                                <p style={{ marginTop: "8px" }}>
                                    {thumbnailMessage}
                                </p>
                            )}
                        </div>

                        <div className="scheduled-card-actions">
                            <button
                                type="button"
                                className="primary-button"
                                onClick={handleUpdateSchedule}
                                disabled={savingEdit}
                            >
                                {savingEdit ? "Saving..." : "Save Changes"}
                            </button>

                            <button
                                type="button"
                                className="cancel-button"
                                onClick={() => setEditingVideo(null)}
                                disabled={savingEdit}
                            >
                                Close
                            </button>
                        </div>
                    </div>


                </div>
            )
            }

            {
                loading ? (
                    <div className="scheduled-message">
                        <p>Loading your videos...</p>
                    </div>
                ) : error ? (
                    <div className="scheduled-message">
                        <p className="project-error">{error}</p>
                        <button className="scheduled-refresh" onClick={loadScheduledVideos}>
                            Try Again
                        </button>
                    </div>
                ) : scheduledVideos.length === 0 ? (
                    <div className="scheduled-message">
                        <div className="scheduled-empty-icon">▣</div>
                        <h3>No videos yet</h3>
                        <p>Your scheduled and published videos will appear here.</p>
                    </div>
                ) : (
                    <div className="scheduled-video-grid">
                        {scheduledVideos.map((video) => (
                            <article className="scheduled-video-card" key={video.id}>
                                <div className="scheduled-card-top">
                                    <div className="scheduled-video-icon">▶</div>

                                    <span className={`scheduled-status status-${video.status}`}>
                                        {video.status}
                                    </span>
                                </div>

                                <div className="scheduled-card-content">
                                    <h3>{video.title}</h3>

                                    <p className="scheduled-description">
                                        {video.description || "No description provided."}
                                    </p>

                                    <div className="scheduled-detail">
                                        <span>◷ Scheduled date</span>
                                        <strong>{formatDate(video.scheduled_at)}</strong>
                                    </div>

                                    <div className="scheduled-detail">
                                        <span>▣ Video ID</span>
                                        <strong>#{video.video_id}</strong>
                                    </div>

                                    <div className="scheduled-detail">
                                        <span>◉ Visibility</span>
                                        <strong className="visibility-label">
                                            {video.visibility}
                                        </strong>
                                    </div>

                                    {video.tags?.length > 0 && (
                                        <div className="scheduled-tags">
                                            {video.tags.map((tag, index) => (
                                                <span key={`${tag}-${index}`}>#{tag}</span>
                                            ))}
                                        </div>
                                    )}

                                    {video.error_message && (
                                        <p className="project-error">{video.error_message}</p>
                                    )}
                                </div>

                                <div className="scheduled-card-footer">
                                    <span>Schedule #{video.id}</span>

                                    {video.published_url ? (
                                        <a
                                            href={video.published_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="scheduled-youtube-link"
                                        >
                                            Watch on YouTube ↗
                                        </a>
                                    ) : (
                                        <span className="scheduled-waiting">Awaiting upload</span>
                                    )}
                                </div>

                                {video.status === "scheduled" && (
                                    <div className="scheduled-card-actions">
                                        <button
                                            type="button"
                                            className="primary-button"
                                            onClick={() => {
                                                setEditingVideo(video);
                                                setEditDate(
                                                    new Date(
                                                        new Date(video.scheduled_at).getTime() -
                                                        new Date(video.scheduled_at).getTimezoneOffset() * 60000
                                                    ).toISOString().slice(0, 16)
                                                );
                                                setEditTitle(video.title);
                                                setEditDescription(video.description || "");
                                                setEditTags((video.tags || []).join(", "));
                                                setEditVisibility(video.visibility || "private");
                                                setError("");
                                            }}
                                        >
                                            Edit
                                        </button>

                                        <button
                                            type="button"
                                            className="cancel-button"
                                            onClick={() => handleDeleteSchedule(video.id)}
                                            disabled={deletingId === video.id}
                                        >
                                            {deletingId === video.id ? "Cancelling..." : "Cancel"}
                                        </button>
                                    </div>
                                )}
                            </article>
                        ))}
                    </div>
                )
            }
        </div >
    );
}

export default ScheduledVideosPage;

