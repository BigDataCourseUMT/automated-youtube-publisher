const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

export function getYouTubeConnectUrl() {
  return `${API_BASE_URL}/auth/youtube/connect`;
}

// Store and retrieve the login session
export function getAuthToken() {
  return sessionStorage.getItem("access_token");
}

export function getAuthUser() {
  try {
    return JSON.parse(sessionStorage.getItem("auth_user") || "null");
  } catch {
    return null;
  }
}

export function logoutUser() {
  sessionStorage.removeItem("access_token");
  sessionStorage.removeItem("auth_user");
}

// Reusable function for communicating with FastAPI
async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(getAuthToken()
        ? { Authorization: `Bearer ${getAuthToken()}` }
        : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    let errorMessage = "Something went wrong";

    try {
      const errorData = await response.json();
      errorMessage = errorData.detail || errorMessage;
    } catch {
      errorMessage = response.statusText || errorMessage;
    }

    throw new Error(errorMessage);
  }

  // Handle responses that don't contain JSON
  if (response.status === 204) {
    return null;
  }

  return response.json();
}

// Check backend connection
export async function getBackendHealth() {
  return apiRequest("/health");
}

// Get all projects
export async function getProjects() {
  return apiRequest("/projects/");
}

// Get one project
export async function getProject(projectId) {
  return apiRequest(`/projects/${projectId}`);
}

// Create a project
export async function createProject(projectData) {
  return apiRequest("/projects/", {
    method: "POST",
    body: JSON.stringify(projectData),
  });
}

// Update a project
export async function updateProject(projectId, projectData) {
  return apiRequest(`/projects/${projectId}`, {
    method: "PUT",
    body: JSON.stringify(projectData),
  });
}

// Delete a project
export async function deleteProject(projectId) {
  return apiRequest(`/projects/${projectId}`, {
    method: "DELETE",
  });
}

// Get products belonging to a project
export async function getProducts(projectId) {
  return apiRequest(`/projects/${projectId}/products/`);
}

// Create a product
export async function createProduct(projectId, productData) {
  return apiRequest(`/projects/${projectId}/products/`, {
    method: "POST",
    body: JSON.stringify(productData),
  });
}

// Update a product
export async function updateProduct(productId, productData) {
  return apiRequest(`/products/${productId}`, {
    method: "PUT",
    body: JSON.stringify(productData),
  });
}

// Delete a product
export async function deleteProduct(productId) {
  return apiRequest(`/products/${productId}`, {
    method: "DELETE",
  });
}

// Upload multiple product images
export async function uploadProductImages(productId, files) {
  const formData = new FormData();

  for (const file of files) {
    formData.append("files", file);
  }

  const response = await fetch(
    `${API_BASE_URL}/products/${productId}/images/`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    let errorMessage = "Image upload failed";

    try {
      const errorData = await response.json();
      errorMessage = errorData.detail || errorMessage;
    } catch {
      errorMessage = response.statusText || errorMessage;
    }

    throw new Error(errorMessage);
  }

  return response.json();
}

// Get uploaded images for a product
export async function getProductImages(productId) {
  return apiRequest(`/products/${productId}/images/`);
}

// Get the URL of a product image
export function getProductImageUrl(imageId) {
  return `${API_BASE_URL}/images/${imageId}/file`;
}



// Upload a video for a product
export async function uploadProductVideo(productId, file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_BASE_URL}/products/${productId}/videos/`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    let errorMessage = "Video upload failed";

    try {
      const errorData = await response.json();
      errorMessage = errorData.detail || errorMessage;
    } catch {
      errorMessage = response.statusText || errorMessage;
    }

    throw new Error(errorMessage);
  }

  return response.json();
}

// Get uploaded videos for a product
export async function getProductVideos(productId) {
  return apiRequest(`/products/${productId}/videos/`);
}

// Delete an uploaded product video
export async function deleteProductVideo(videoId) {
  return apiRequest(`/videos/${videoId}`, {
    method: "DELETE",
  });
}

// Get a temporary preview URL for a video
export async function getVideoPreviewUrl(videoId) {
  return apiRequest(`/videos/${videoId}/preview`);
}


// Create a scheduled video
export async function createScheduledVideo(scheduleData) {
  return apiRequest("/scheduled-videos/", {
    method: "POST",
    body: JSON.stringify(scheduleData),
  });
}

// Get all scheduled videos
export async function getScheduledVideos() {
  return apiRequest("/scheduled-videos/");
}


export async function getYouTubeAccounts() {
  return apiRequest("/auth/youtube/accounts");
}


// Update a scheduled video
export async function updateScheduledVideo(scheduleId, scheduleData) {
  return apiRequest(`/scheduled-videos/${scheduleId}`, {
    method: "PATCH",
    body: JSON.stringify(scheduleData),
  });
}

// Delete a scheduled video
export async function deleteScheduledVideo(scheduleId) {
  return apiRequest(`/scheduled-videos/${scheduleId}`, {
    method: "DELETE",
  });
}



// Upload a custom thumbnail for a scheduled video
export async function uploadScheduledThumbnail(scheduleId, file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_BASE_URL}/scheduled-videos/${scheduleId}/thumbnail`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    let errorMessage = "Thumbnail upload failed";

    try {
      const errorData = await response.json();
      errorMessage = errorData.detail || errorMessage;
    } catch {
      errorMessage = response.statusText || errorMessage;
    }

    throw new Error(errorMessage);
  }

  return response.json();
}


// Get the saved thumbnail image for a scheduled video
export function getScheduledThumbnailUrl(scheduleId) {
  return `${API_BASE_URL}/scheduled-videos/${scheduleId}/thumbnail`;
}


// Register a new user
export async function registerUser(userData) {
  return apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify(userData),
  });
}

// Log in an existing user
export async function loginUser(credentials) {
  const data = await apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });

  sessionStorage.setItem("access_token", data.access_token);
  sessionStorage.setItem("auth_user", JSON.stringify(data.user));

  return data;
}