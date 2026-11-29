import { useState, useEffect } from "react";
import ScheduledVideosPage from "./ScheduledVideosPage";
import "./App.css";
import {
  getBackendHealth,
  getProjects,
  getProducts,
  createProject,
  updateProject,
  deleteProject,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImages,
  getProductImages,
  getProductImageUrl,
  uploadProductVideo,
  getProductVideos,
  getVideoPreviewUrl,
  deleteProductVideo,
  getScheduledVideos,
  createScheduledVideo,
  getAuthUser,
  loginUser,
  logoutUser,
  registerUser,
  getYouTubeAccounts,
  getYouTubeConnectUrl,
} from "./api";

const navigation = [
  {
    section: "WORKSPACE", items: [
      { name: "Overview", icon: "⌂" },
      { name: "Projects", icon: "▦" },
      { name: "Product Management", icon: "package" },
      { name: "Product Images", icon: "▧" },
      { name: "Video Library", icon: "▷" },
    ]
  },
  {
    section: "PUBLISHING", items: [
      { name: "Scheduled Videos", icon: "◷" },
      { name: "Published Videos", icon: "✓" },
    ]
  },
  {
    section: "SETTINGS", items: [
      { name: "YouTube Account", icon: "▶" },
      { name: "Settings", icon: "⚙" },
    ]
  },
];


function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  async function loadProjects() {
    try {
      setLoading(true);
      setError("");
      const data = await getProjects();
      setProjects(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProjects();
  }, []);

  function openCreateForm() {
    setEditingId(null);
    setName("");
    setDescription("");
    setShowForm(true);
  }

  function openEditForm(project) {
    setEditingId(project.id);
    setName(project.name);
    setDescription(project.description || "");
    setShowForm(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!name.trim()) {
      setError("Project name is required.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      const projectData = {
        name: name.trim(),
        description: description.trim() || null,
      };

      if (editingId !== null) {
        await updateProject(editingId, projectData);
      } else {
        await createProject(projectData);
      }

      setShowForm(false);
      setName("");
      setDescription("");
      setEditingId(null);

      await loadProjects();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(projectId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this project?"
    );

    if (!confirmed) return;

    try {
      setError("");
      await deleteProject(projectId);
      await loadProjects();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="projects-page">
      <div className="projects-heading">
        <div>
          <h2>Your Projects</h2>
          <p>Create and manage your product video projects.</p>
        </div>

        <button className="primary-button" onClick={openCreateForm}>
          + New Project
        </button>
      </div>

      {error && <div className="project-error">{error}</div>}

      {showForm && (
        <form className="project-form panel" onSubmit={handleSubmit}>
          <h3>{editingId !== null ? "Edit Project" : "Create New Project"}</h3>

          <label htmlFor="project-name">Project Name</label>
          <input
            id="project-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Enter project name"
            maxLength={150}
            required
          />

          <label htmlFor="project-description">Description</label>
          <textarea
            id="project-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Describe your project (optional)"
            rows={4}
          />

          <div className="project-form-actions">
            <button
              type="button"
              className="cancel-button"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={saving}
            >
              {saving ? "Saving..." : editingId !== null ? "Save Changes" : "Create Project"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="panel projects-message">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="panel projects-empty">
          <div className="placeholder-icon">▦</div>
          <h3>No projects yet</h3>
          <p>Create your first project to start organizing your product videos.</p>
          <button className="primary-button" onClick={openCreateForm}>
            + Create Your First Project
          </button>
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => (
            <div className="panel project-card" key={project.id}>
              <div className="project-card-top">
                <div className="project-card-icon">▦</div>
                <span>Project #{project.id}</span>
              </div>

              <h3>{project.name}</h3>

              <p className="project-description">
                {project.description || "No description provided."}
              </p>

              <div className="project-date">
                Created: {new Date(project.created_at).toLocaleDateString()}
              </div>

              <div className="project-card-actions">
                <button
                  className="edit-button"
                  onClick={() => openEditForm(project)}
                >
                  Edit
                </button>

                <button
                  className="delete-button"
                  onClick={() => handleDelete(project.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}



function VideoLibraryPage() {
  const [projects, setProjects] = useState([]);
  const [products, setProducts] = useState([]);
  const [videos, setVideos] = useState([]);

  const [projectId, setProjectId] = useState("");
  const [productId, setProductId] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);

  // Video scheduling state
  const [schedulingVideo, setSchedulingVideo] = useState(null);
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTitle, setScheduleTitle] = useState("");
  const [scheduleDescription, setScheduleDescription] = useState("");
  const [scheduleTags, setScheduleTags] = useState("");
  const [scheduleVisibility, setScheduleVisibility] = useState("private");
  const [scheduling, setScheduling] = useState(false);

  const [previewUrl, setPreviewUrl] = useState("");
  const [previewTitle, setPreviewTitle] = useState("");

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load projects
  useEffect(() => {
    getProjects()
      .then(setProjects)
      .catch((err) => setError(err.message));
  }, []);

  // Load products when project changes
  useEffect(() => {
    setProducts([]);
    setProductId("");
    setVideos([]);
    setPreviewUrl("");

    if (!projectId) return;

    getProducts(projectId)
      .then(setProducts)
      .catch((err) => setError(err.message));
  }, [projectId]);

  // Load videos when product changes
  async function loadVideos() {
    if (!productId) return;

    try {
      setLoading(true);
      setError("");

      const data = await getProductVideos(productId);
      setVideos(data.videos || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setVideos([]);
    setPreviewUrl("");

    if (productId) {
      loadVideos();
    }
  }, [productId]);

  // Upload selected video
  async function handleUpload() {
    if (!productId) {
      setError("Please select a product first.");
      return;
    }

    if (!selectedFile) {
      setError("Please choose a video file.");
      return;
    }

    try {
      setUploading(true);
      setError("");
      setSuccess("");

      await uploadProductVideo(productId, selectedFile);

      setSelectedFile(null);
      document.getElementById("video-file-input").value = "";

      setSuccess("Video uploaded successfully!");
      await loadVideos();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  // Generate video preview
  async function handlePreview(video) {
    try {
      setError("");
      setPreviewUrl("");

      const data = await getVideoPreviewUrl(video.id);

      setPreviewUrl(data.preview_url);
      setPreviewTitle(video.original_filename);
    } catch (err) {
      setError(err.message);
    }
  }

  // Delete uploaded video
  async function handleDeleteVideo(video) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${video.original_filename}"?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await deleteProductVideo(video.id);

      setSuccess("Video deleted successfully!");

      // Close preview if the deleted video was being previewed
      setPreviewUrl("");
      setPreviewTitle("");

      await loadVideos();
    } catch (err) {
      setError(err.message);
    }
  }

  // Create scheduled video
  async function handleScheduleVideo() {
    if (!schedulingVideo) {
      setError("Please select a video to schedule.");
      return;
    }

    if (!scheduleDate) {
      setError("Please select a publishing date and time.");
      return;
    }

    if (!scheduleTitle.trim()) {
      setError("Please enter a YouTube video title.");
      return;
    }

    const scheduledAt = new Date(scheduleDate);

    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) {
      setError("Please select a valid future date and time.");
      return;
    }

    try {
      setScheduling(true);
      setError("");
      setSuccess("");

      const scheduleData = {
        video_id: schedulingVideo.id,
        scheduled_at: scheduledAt.toISOString(),
        title: scheduleTitle.trim(),
        description: scheduleDescription,
        tags: scheduleTags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        visibility: scheduleVisibility,
      };

      await createScheduledVideo(scheduleData);

      setSuccess("Video scheduled successfully!");
      setSchedulingVideo(null);
      setScheduleDate("");
      setScheduleTitle("");
      setScheduleDescription("");
      setScheduleTags("");
      setScheduleVisibility("private");
    } catch (err) {
      setError(err.message);
    } finally {
      setScheduling(false);
    }
  }

  return (
    <div className="projects-page">
      <div className="projects-heading">
        <div>
          <h2>Video Library</h2>
          <p>Upload, organize, and preview your product videos.</p>
        </div>
      </div>

      {error && <div className="project-error">{error}</div>}
      {success && <div className="image-success">{success}</div>}

      <div className="panel project-form">
        <h3>Select Project</h3>

        <select
          value={projectId}
          onChange={(event) => {
            setProjectId(event.target.value);
            setError("");
            setSuccess("");
          }}
        >
          <option value="">Choose a project</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>

        <h3>Select Product</h3>

        <select
          value={productId}
          onChange={(event) => {
            setProductId(event.target.value);
            setError("");
            setSuccess("");
          }}
          disabled={!projectId}
        >
          <option value="">Choose a product</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </select>

        <h3>Upload Product Video</h3>

        <input
          id="video-file-input"
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          onChange={(event) =>
            setSelectedFile(event.target.files?.[0] || null)
          }
          disabled={!productId || uploading}
        />

        {selectedFile && (
          <p>Selected: {selectedFile.name}</p>
        )}

        <button
          className="primary-button"
          onClick={handleUpload}
          disabled={!productId || !selectedFile || uploading}
        >
          {uploading ? "Uploading..." : "Upload Video"}
        </button>

        <p>Supported formats: MP4, WEBM, and MOV. Maximum size: 500 MB.</p>
      </div>

      <div className="panel project-form">
        <h3>Uploaded Videos</h3>

        {!productId ? (
          <p>Select a product to view its videos.</p>
        ) : loading ? (
          <p>Loading videos...</p>
        ) : videos.length === 0 ? (
          <p>No videos uploaded for this product yet.</p>
        ) : (
          <div className="video-library-list">
            {videos.map((video) => (
              <div className="product-item" key={video.id}>
                <div>
                  <h3>{video.original_filename}</h3>
                  <p>
                    {(video.file_size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                  <p>
                    Status: {video.status}
                  </p>
                  <p>
                    Uploaded:{" "}
                    {new Date(video.created_at).toLocaleString()}
                  </p>
                </div>

                <div className="product-actions">
                  <button
                    type="button"
                    onClick={() => handlePreview(video)}
                  >
                    Preview
                  </button>

                  <button
                    type="button"
                    className="delete-button"
                    onClick={() => handleDeleteVideo(video)}
                  >
                    Delete
                  </button>

                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => {
                      setSchedulingVideo(video);
                      setScheduleTitle(
                        video.original_filename.replace(/\.[^/.]+$/, "")
                      );
                      setScheduleDate("");
                      setScheduleDescription("");
                      setScheduleTags("");
                      setScheduleVisibility("private");
                      setError("");
                      setSuccess("");
                    }}
                  >
                    Schedule
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {schedulingVideo && (
        <div className="panel project-form">
          <h3>Schedule YouTube Video</h3>

          <p>
            Selected video: {schedulingVideo.original_filename}
          </p>

          <label>Publishing Date and Time</label>
          <input
            type="datetime-local"
            value={scheduleDate}
            min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 16)}
            onChange={(event) => setScheduleDate(event.target.value)}
          />

          <label>YouTube Title</label>
          <input
            type="text"
            value={scheduleTitle}
            maxLength={255}
            onChange={(event) => setScheduleTitle(event.target.value)}
            placeholder="Enter video title"
          />

          <label>Description</label>
          <textarea
            value={scheduleDescription}
            onChange={(event) => setScheduleDescription(event.target.value)}
            placeholder="Enter video description"
            rows={4}
          />

          <label>Tags (separated by commas)</label>
          <input
            type="text"
            value={scheduleTags}
            onChange={(event) => setScheduleTags(event.target.value)}
            placeholder="product, promotion, marketing"
          />

          <label>Visibility</label>
          <select
            value={scheduleVisibility}
            onChange={(event) => setScheduleVisibility(event.target.value)}
          >
            <option value="private">Private</option>
            <option value="unlisted">Unlisted</option>
            <option value="public">Public</option>
          </select>

          <div className="product-actions">
            <button
              type="button"
              className="primary-button"
              onClick={handleScheduleVideo}
              disabled={scheduling}
            >
              {scheduling ? "Scheduling..." : "Confirm Schedule"}
            </button>

            <button
              type="button"
              className="cancel-button"
              onClick={() => setSchedulingVideo(null)}
              disabled={scheduling}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {previewUrl && (
        <div className="panel project-form">
          <h3>Video Preview</h3>
          <p>{previewTitle}</p>

          <video
            key={previewUrl}
            src={previewUrl}
            controls
            style={{
              width: "100%",
              maxHeight: "500px",
              borderRadius: "10px",
              backgroundColor: "#000",
            }}
          >
            Your browser does not support video playback.
          </video>

          <button
            className="cancel-button"
            onClick={() => {
              setPreviewUrl("");
              setPreviewTitle("");
            }}
          >
            Close Preview
          </button>
        </div>
      )}
    </div>
  );
}


function ProductManagementPage() {
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState("");
  const [products, setProducts] = useState([]);

  const [form, setForm] = useState({
    name: "",
    title: "",
    description: "",
  });

  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadProjects();
  }, []);

  async function loadProjects() {
    try {
      setLoading(true);
      const data = await getProjects();

      setProjects(data);

      if (data.length > 0) {
        setSelectedProject(String(data[0].id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (selectedProject) {
      loadProducts();
    } else {
      setProducts([]);
    }
  }, [selectedProject]);

  async function loadProducts() {
    try {
      setLoading(true);
      setError("");

      const data = await getProducts(selectedProject);
      setProducts(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function resetForm() {
    setForm({
      name: "",
      title: "",
      description: "",
    });

    setEditingId(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!selectedProject) {
      setError("Please select a project first.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const productData = {
        name: form.name.trim(),
        title: form.title.trim() || null,
        description: form.description.trim() || null,
      };

      if (editingId) {
        await updateProduct(editingId, productData);
        setSuccess("Product updated successfully.");
      } else {
        await createProduct(selectedProject, productData);
        setSuccess("Product created successfully.");
      }

      resetForm();
      await loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(product) {
    setEditingId(product.id);

    setForm({
      name: product.name || "",
      title: product.title || "",
      description: product.description || "",
    });

    setError("");
    setSuccess("");
  }

  async function handleDelete(productId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this product?"
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await deleteProduct(productId);
      setSuccess("Product deleted successfully.");

      if (editingId === productId) {
        resetForm();
      }

      await loadProducts();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page-content product-management-page">
      <div className="page-header">
        <div>
          <h1>Product Management</h1>
          <p>Create, edit, and manage your project products.</p>
        </div>
      </div>

      <div className="content-card">
        <h2>Select Project</h2>

        <select
          value={selectedProject}
          onChange={(event) => {
            resetForm();
            setSelectedProject(event.target.value);
            setError("");
            setSuccess("");
          }}
        >
          <option value="">Select a project</option>

          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </div>

      {selectedProject && (
        <>
          <div className="content-card">
            <h2>{editingId ? "Edit Product" : "Add New Product"}</h2>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Product Name *</label>
                <input
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Enter product name"
                  maxLength={200}
                  required
                />
              </div>

              <div className="form-group">
                <label>Video Title</label>
                <input
                  type="text"
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="Enter video title"
                  maxLength={250}
                />
              </div>

              <div className="form-group">
                <label>Product Description</label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Describe your product"
                  rows={4}
                />
              </div>

              <div className="form-actions">
                <button type="submit" disabled={saving}>
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Product"
                      : "Create Product"}
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="content-card">
            <h2>Products</h2>

            {loading ? (
              <p>Loading products...</p>
            ) : products.length === 0 ? (
              <p>No products found in this project.</p>
            ) : (
              <div className="product-list">
                {products.map((product) => (
                  <div className="product-item" key={product.id}>
                    <div>
                      <h3>{product.name}</h3>

                      {product.title && <p>{product.title}</p>}

                      {product.description && (
                        <p>{product.description}</p>
                      )}
                    </div>

                    <div className="product-actions">
                      <button
                        type="button"
                        onClick={() => handleEdit(product)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(product.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {error && <p className="error-message">{error}</p>}
      {success && <p className="success-message">{success}</p>}
    </div>
  );
}


function ProductImagesPage() {
  const [projects, setProjects] = useState([]);
  const [products, setProducts] = useState([]);
  const [images, setImages] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);

  const [projectId, setProjectId] = useState("");
  const [productId, setProductId] = useState("");

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [previewUrls, setPreviewUrls] = useState([]);

  // Load projects
  useEffect(() => {
    getProjects()
      .then(setProjects)
      .catch((err) => setError(err.message));
  }, []);

  // Load products when a project is selected
  useEffect(() => {
    setProducts([]);
    setProductId("");
    setImages([]);

    if (!projectId) return;

    getProducts(projectId)
      .then(setProducts)
      .catch((err) => setError(err.message));
  }, [projectId]);

  // Load uploaded image records when a product is selected
  useEffect(() => {
    setImages([]);
    if (!productId) return;

    setLoading(true);

    getProductImages(productId)
      .then(setImages)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [productId]);

  // Generate previews for selected files
  useEffect(() => {
    const urls = selectedFiles.map((file) =>
      URL.createObjectURL(file)
    );

    setPreviewUrls(urls);

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [selectedFiles]);

  function handleFileChange(event) {
    setSelectedFiles(Array.from(event.target.files || []));
    setError("");
    setSuccess("");
  }

  async function handleUpload() {
    if (!productId) {
      setError("Please select a product first.");
      return;
    }

    if (selectedFiles.length === 0) {
      setError("Please select at least one image.");
      return;
    }

    try {
      setUploading(true);
      setError("");
      setSuccess("");

      const uploadedImages = await uploadProductImages(
        productId,
        selectedFiles
      );

      setImages((previous) => [...previous, ...uploadedImages]);
      setSelectedFiles([]);
      setSuccess(`${uploadedImages.length} image(s) uploaded successfully!`);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="projects-page">
      <div className="projects-heading">
        <div>
          <h2>Product Images</h2>
          <p>Upload and manage images of your products.</p>
        </div>
      </div>

      {error && <div className="project-error">{error}</div>}
      {success && <div className="image-success">{success}</div>}

      <div className="panel project-form">
        <h3>Select Project</h3>

        <select
          value={projectId}
          onChange={(event) => {
            setProjectId(event.target.value);
            setError("");
            setSuccess("");
          }}
        >
          <option value="">Choose a project</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>

        <h3>Select Product</h3>

        <select
          value={productId}
          onChange={(event) => {
            setProductId(event.target.value);
            setError("");
            setSuccess("");
          }}
          disabled={!projectId}
        >
          <option value="">Choose a product</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </select>

        <h3>Choose Product Images</h3>

        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFileChange}
          disabled={!productId || uploading}
        />

        <p>
          Select multiple JPG, PNG, or WEBP images.
          Maximum size: 5 MB per image.
        </p>

        {previewUrls.length > 0 && (
          <div className="image-preview-grid">
            {previewUrls.map((url, index) => (
              <div className="image-preview-card" key={url}>
                <img src={url} alt={selectedFiles[index].name} />
                <span>{selectedFiles[index].name}</span>
              </div>
            ))}
          </div>
        )}

        <button
          className="primary-button"
          onClick={handleUpload}
          disabled={!productId || selectedFiles.length === 0 || uploading}
        >
          {uploading
            ? "Uploading..."
            : `Upload ${selectedFiles.length} Image(s)`}
        </button>
      </div>

      <div className="panel project-form">
        <h3>Uploaded Images</h3>

        {!productId ? (
          <p>Select a product to view its uploaded images.</p>
        ) : loading ? (
          <p>Loading images...</p>
        ) : images.length === 0 ? (
          <p>No images uploaded for this product yet.</p>
        ) : (
          <div>
            {images.map((image) => (
              <div key={image.id}>
                <img
                  src={getProductImageUrl(image.id)}
                  alt={image.original_filename}
                  className="uploaded-image-thumbnail"
                />
                <strong>{image.original_filename}</strong>
                <span>{image.content_type}</span>
                <span>{(image.file_size / 1024).toFixed(2)} KB</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}



function PublishedVideosPage() {
  const [publishedVideos, setPublishedVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPublishedVideos = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getScheduledVideos();
      const allVideos = response.scheduled_videos || [];

      const published = allVideos.filter(
        (video) => video.status?.toLowerCase() === "published"
      );

      setPublishedVideos(published);
    } catch (err) {
      console.error("Error loading published videos:", err);
      setError("Unable to load published videos. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPublishedVideos();
  }, []);

  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleString();
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Published Videos</h2>
          <p>View your successfully published YouTube videos.</p>
        </div>

        <button
          className="primary-button"
          onClick={loadPublishedVideos}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {loading ? (
        <div className="panel">
          <p>Loading published videos...</p>
        </div>
      ) : error ? (
        <div className="panel">
          <p>{error}</p>
          <button className="primary-button" onClick={loadPublishedVideos}>
            Try Again
          </button>
        </div>
      ) : publishedVideos.length === 0 ? (
        <div className="panel placeholder-panel">
          <div className="placeholder-icon">✓</div>
          <h3>No Published Videos Yet</h3>
          <p>
            Videos that are successfully published to YouTube
            will appear here.
          </p>
        </div>
      ) : (
        <div className="video-grid">
          {publishedVideos.map((video) => {
            const youtubeUrl =
              video.youtube_url ||
              video.youtube_video_url ||
              (video.youtube_video_id
                ? `https://www.youtube.com/watch?v=${video.youtube_video_id}`
                : "");

            return (
              <div className="panel" key={video.id}>
                <h3>{video.title || "Untitled Video"}</h3>

                <p>{video.description || "No description available."}</p>

                <p>
                  <strong>Published:</strong>{" "}
                  {formatDate(video.published_at || video.scheduled_at)}
                </p>

                <p>
                  <strong>Visibility:</strong>{" "}
                  {video.visibility || "Not specified"}
                </p>

                <span className="status-badge">
                  Published
                </span>

                {youtubeUrl ? (
                  <p>
                    <a
                      href={youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Watch on YouTube ↗
                    </a>
                  </p>
                ) : (
                  <p>YouTube link is unavailable.</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}


function YouTubeAccountPage() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAccounts() {
    try {
      setLoading(true);
      setError("");
      const data = await getYouTubeAccounts();
      setAccounts(data.accounts || []);
    } catch (err) {
      setError(err.message || "Unable to load YouTube accounts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAccounts();
  }, []);

  function handleConnect() {
    window.location.href = getYouTubeConnectUrl();
  }

  return (
    <div className="projects-page">
      <div className="projects-heading">
        <div>
          <h2>YouTube Account</h2>
          <p>Connect and manage your YouTube channels.</p>
        </div>
        <button className="primary-button" onClick={handleConnect}>
          + Connect YouTube Account
        </button>
      </div>

      {error && <div className="project-error">{error}</div>}

      <div className="panel project-form">
        <div className="panel-heading">
          <div>
            <h3>Connected Accounts</h3>
            <p>{accounts.length} YouTube account(s) connected</p>
          </div>

          <button
            className="cancel-button"
            onClick={loadAccounts}
            disabled={loading}
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        {loading ? (
          <p>Loading YouTube accounts...</p>
        ) : accounts.length === 0 ? (
          <div className="projects-empty">
            <h3>No YouTube Accounts Connected</h3>
            <p>Connect your YouTube channel to start publishing videos automatically.</p>
            <button className="primary-button" onClick={handleConnect}>
              Connect YouTube
            </button>
          </div>
        ) : (
          <div className="product-list">
            {accounts.map((account) => (
              <div className="product-item" key={account.id}>
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                  {account.channel_thumbnail_url ? (
                    <img
                      src={account.channel_thumbnail_url}
                      alt={account.channel_title}
                      style={{
                        width: "56px",
                        height: "56px",
                        borderRadius: "50%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <div className="profile-avatar">▶</div>
                  )}

                  <div>
                    <h3>{account.channel_title || "YouTube Channel"}</h3>
                    <p>Channel ID: {account.channel_id}</p>
                    <span className="status-badge">Connected</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);


  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (mode === "register" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      if (mode === "register") {
        await registerUser({
          email: email.trim(),
          password,
        });

        setSuccess("Account created successfully! Please log in.");
        setMode("login");
        setPassword("");
        setConfirmPassword("");
      } else {
        const data = await loginUser({
          email: email.trim(),
          password,
        });

        onAuthenticated(data.user);
      }
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }


  return (
    <div className="auth-page">
      <div className="auth-card panel">
        <div className="brand auth-brand">
          <div className="brand-icon">▶</div>
          <div>
            <h2>PublishFlow</h2>
            <span>VIDEO AUTOMATION</span>
          </div>
        </div>

        <h1>
          {mode === "login" ? "Welcome Back" : "Create Your Account"}
        </h1>

        <p>
          {mode === "login"
            ? "Log in to manage your product videos."
            : "Register to start publishing your product videos."}
        </p>

        {error && <div className="project-error">{error}</div>}
        {success && <div className="image-success">{success}</div>}

        <form onSubmit={handleSubmit}>
          <label htmlFor="auth-email">Email Address</label>
          <input
            id="auth-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter your email"
            autoComplete="email"
            required
          />

          <label htmlFor="auth-password">Password</label>
          <input
            id="auth-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            minLength={8}
            maxLength={128}
            required
          />

          {mode === "register" && (
            <>
              <label htmlFor="auth-confirm-password">
                Confirm Password
              </label>
              <input
                id="auth-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
                placeholder="Confirm your password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
              />
            </>
          )}

          <button
            type="submit"
            className="primary-button auth-submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : mode === "login"
                ? "Log In"
                : "Create Account"}
          </button>
        </form>

        <div className="auth-switch">
          {mode === "login"
            ? "Don't have an account?"
            : "Already have an account?"}

          <button
            type="button"
            className="text-button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
              setSuccess("");
              setPassword("");
              setConfirmPassword("");
            }}
          >
            {mode === "login" ? "Register" : "Log In"}
          </button>
        </div>
      </div>
    </div>
  );
}


function App() {
  const [currentUser, setCurrentUser] = useState(() => getAuthUser());
  const [active, setActive] = useState("Overview");
  const [backendStatus, setBackendStatus] = useState("Checking...");

  function handleLogout() {
    logoutUser();
    setCurrentUser(null);
    setActive("Overview");
  }

  const [dashboardStats, setDashboardStats] = useState({
    projects: 0,
    videos: 0,
    scheduled: 0,
    published: 0,
  });

  const [recentVideos, setRecentVideos] = useState([]);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");

  async function loadDashboardStats() {
    try {
      setDashboardLoading(true);
      setDashboardError("");

      const [projects, scheduleData] = await Promise.all([
        getProjects(),
        getScheduledVideos(),
      ]);

      const productLists = await Promise.all(
        projects.map((project) => getProducts(project.id))
      );

      const allProducts = productLists.flat();

      const videoLists = await Promise.all(
        allProducts.map((product) => getProductVideos(product.id))
      );

      const videoCount = videoLists.reduce(
        (total, result) => total + (result.videos || []).length,
        0
      );

      const scheduledVideos = scheduleData.scheduled_videos || [];

      setDashboardStats({
        projects: projects.length,
        videos: videoCount,
        scheduled: scheduledVideos.filter(
          (video) => video.status === "scheduled"
        ).length,
        published: scheduledVideos.filter(
          (video) => video.status === "published"
        ).length,
      });

      const recentRecords = [...scheduledVideos]
        .sort((a, b) => {
          const dateA = new Date(a.created_at || a.scheduled_at);
          const dateB = new Date(b.created_at || b.scheduled_at);
          return dateB - dateA;
        })
        .slice(0, 4);

      setRecentVideos(
        recentRecords.map((video) => ({
          id: video.id,
          title: video.title || "Untitled Video",
          project: `Video #${video.video_id}`,
          date: video.scheduled_at
            ? new Date(video.scheduled_at).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short",
            })
            : "Date unavailable",
          status: video.status || "unknown",
        }))
      );
    } catch (err) {
      setDashboardError(
        err.message || "Failed to load dashboard statistics."
      );
    } finally {
      setDashboardLoading(false);
    }
  }

  useEffect(() => {
    if (currentUser) {
      loadDashboardStats();
    }
  }, [currentUser]);

  useEffect(() => {
    getBackendHealth()
      .then((data) => {
        setBackendStatus(
          data.status === "healthy" ? "Connected" : "Error"
        );
      })
      .catch(() => {
        setBackendStatus("Disconnected");
      });
  }, []);

  const stats = [
    {
      label: "Total Projects",
      value: dashboardLoading ? "..." : dashboardStats.projects,
      detail: "Your product projects",
      icon: "▦",
    },
    {
      label: "Uploaded Videos",
      value: dashboardLoading ? "..." : dashboardStats.videos,
      detail: "Videos in your library",
      icon: "▷",
    },
    {
      label: "Scheduled Videos",
      value: dashboardLoading ? "..." : dashboardStats.scheduled,
      detail: "Waiting to be published",
      icon: "◷",
    },
    {
      label: "Published Videos",
      value: dashboardLoading ? "..." : dashboardStats.published,
      detail: "Successfully published",
      icon: "✓",
    },
  ];

  if (!currentUser) {
    return <AuthPage onAuthenticated={setCurrentUser} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">▶</div>
          <div>
            <h2>PublishFlow</h2>
            <span>VIDEO AUTOMATION</span>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-selector">
          <div className="workspace-avatar">P</div>
          <div className="workspace-info">
            <strong>My Workspace</strong>
            <span>Personal account</span>
          </div>
          <span>⌄</span>
        </div>

        <nav>
          {navigation.map((group) => (
            <div className="nav-group" key={group.section}>
              <p className="nav-heading">{group.section}</p>
              {group.items.map((item) => (
                <button
                  key={item.name}
                  className={`nav-item ${active === item.name ? "active" : ""
                    }`}
                  onClick={() => setActive(item.name)}
                >
                  <span className="nav-icon">
                    {item.name === "Product Management" ? (
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z" />
                        <path d="m3.5 7.5 8.5 4.5 8.5-4.5" />
                        <path d="M12 12v9" />
                        <path d="m7.5 5.25 9 4.5" />
                      </svg>
                    ) : (
                      item.icon
                    )}
                  </span>
                  {item.name}
                  {item.name === "Scheduled Videos" && (
                    <span className="nav-count">
                      {dashboardStats.scheduled}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">?</div>
            <strong>Need help?</strong>
            <p>
              Learn how to manage your video publishing workflow.
            </p>
            <button
              onClick={() =>
                alert("Help documentation will be added later.")
              }
            >
              View documentation →
            </button>
          </div>

          <div className="profile">
            <div className="profile-avatar">
              {currentUser.email.charAt(0).toUpperCase()}
            </div>

            <div className="profile-info">
              <strong>{currentUser.email}</strong>
              <span>Signed In</span>
            </div>

            <button
              type="button"
              className="cancel-button"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>{active}</strong>
          </div>

          <div className="topbar-actions">
            <button className="icon-button" aria-label="Notifications">
              ♧
            </button>
            <div className="topbar-divider"></div>
            <div className="topbar-user">U</div>
            <span className="api-status">
              <span
                className={`api-dot ${backendStatus === "Connected" ? "online" : "offline"
                  }`}
              ></span>
              API: {backendStatus}
            </span>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-section">
            <div>
              <p className="eyebrow">
                THURSDAY, NOVEMBER 26, 2026
              </p>
              <h1>
                {active === "Overview" ? "Welcome back!" : active}
              </h1>
              <p className="welcome-subtitle">
                Manage your product videos and automate your YouTube
                publishing.
              </p>
            </div>

            <button
              className="primary-button"
              onClick={() => setActive("Projects")}
            >
              <span>＋</span> Create Project
            </button>
          </section>

          {active === "Projects" ? (
            <ProjectsPage />
          ) : active === "Product Management" ? (
            <ProductManagementPage />
          ) : active === "Product Images" ? (
            <ProductImagesPage />
          ) : active === "Video Library" ? (
            <VideoLibraryPage />
          ) : active === "Scheduled Videos" ? (
            <ScheduledVideosPage />
          ) : active === "Overview" ? (
            <>
              {dashboardError && (
                <div className="project-error">
                  {dashboardError}
                  <button onClick={loadDashboardStats}>
                    Retry
                  </button>
                </div>
              )}

              <section className="stats-grid">
                {stats.map((stat) => (
                  <div className="stat-card" key={stat.label}>
                    <div className="stat-top">
                      <span>{stat.label}</span>
                      <div className="stat-icon">{stat.icon}</div>
                    </div>
                    <h2>{stat.value}</h2>
                    <p>{stat.detail}</p>
                  </div>
                ))}
              </section>

              <section className="content-grid">
                <div className="panel recent-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Recent Videos</h3>
                      <p>Track your latest video activity</p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => setActive("Scheduled Videos")}
                    >
                      View all →
                    </button>
                  </div>

                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>VIDEO</th>
                          <th>SCHEDULE</th>
                          <th>STATUS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboardLoading ? (
                          <tr>
                            <td colSpan="3">Loading recent videos...</td>
                          </tr>
                        ) : recentVideos.length === 0 ? (
                          <tr>
                            <td colSpan="3">
                              No scheduled or published videos yet.
                            </td>
                          </tr>
                        ) : (
                          recentVideos.map((video) => (
                            <tr key={video.id}>
                              <td>
                                <div className="video-cell">
                                  <div className="video-thumbnail">▶</div>
                                  <div>
                                    <strong>{video.title}</strong>
                                    <span>{video.project}</span>
                                  </div>
                                </div>
                              </td>
                              <td className="date-cell">{video.date}</td>
                              <td>
                                <span
                                  className={`status ${video.status.toLowerCase()}`}
                                >
                                  {video.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="right-column">
                  <div className="panel youtube-panel">
                    <div className="youtube-icon">▶</div>
                    <h3>YouTube Account</h3>
                    <p>
                      Connect your YouTube channel to start automating
                      your video publishing.
                    </p>
                    <button
                      className="connect-button"
                      onClick={() => setActive("YouTube Account")}
                    >
                      Connect YouTube
                    </button>
                    <span className="connection-note">
                      Account status will be loaded here.
                    </span>
                  </div>

                  <div className="panel quick-panel">
                    <h3>Quick Actions</h3>
                    <button onClick={() => setActive("Projects")}>
                      <span className="quick-icon purple">＋</span>
                      <span>
                        <strong>New Project</strong>
                        <small>Create a product project</small>
                      </span>
                      <b>→</b>
                    </button>

                    <button onClick={() => setActive("Video Library")}>
                      <span className="quick-icon blue">↑</span>
                      <span>
                        <strong>Upload Video</strong>
                        <small>Add a finished video</small>
                      </span>
                      <b>→</b>
                    </button>

                    <button onClick={() => setActive("Scheduled Videos")}>
                      <span className="quick-icon orange">◷</span>
                      <span>
                        <strong>Schedule Video</strong>
                        <small>Plan your next publication</small>
                      </span>
                      <b>→</b>
                    </button>
                  </div>
                </div>
              </section>

              <div className="footer-note">
                PublishFlow · Product Video Scheduling & YouTube
                Publishing Platform
              </div>
            </>
          ) : active === "Published Videos" ? (
            <PublishedVideosPage />
          ) : active === "YouTube Account" ? (
            <YouTubeAccountPage />
          ) : (
            <section className="panel placeholder-panel">
              <div className="placeholder-icon">âœ¦</div>
              <h2>{active}</h2>
              <p>
                This section is part of your project workflow. We'll
                implement its functionality in the next development steps.
              </p>
              <button
                className="primary-button"
                onClick={() => setActive("Overview")}
              >
                Back to Overview
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;