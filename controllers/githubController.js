import axios from 'axios';

// @desc    Fetch GitHub repository structure
// @route   POST /api/github/repo
// @access  Private
export const fetchRepositoryStructure = async (req, res) => {
    const { repoUrl, path = '' } = req.body;

    if (!repoUrl) {
        return res.status(400).json({ message: 'GitHub Repository URL is required' });
    }

    try {
        // Parse owner and repo name from URL (e.g., https://github.com/owner/repo)
        const urlObj = new URL(repoUrl);
        const pathSegments = urlObj.pathname.split('/').filter(segment => segment);
        
        if (pathSegments.length < 2) {
            return res.status(400).json({ message: 'Invalid GitHub URL. Must be in the format: https://github.com/owner/repo' });
        }

        const owner = pathSegments[0];
        const repo = pathSegments[1].replace('.git', '');

        // Call GitHub contents API
        const githubToken = process.env.GITHUB_TOKEN;
        const headers = githubToken ? { Authorization: `token ${githubToken}` } : {};

        const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
        const response = await axios.get(apiUrl, { headers });

        // Map files list
        const items = response.data.map(item => ({
            name: item.name,
            path: item.path,
            type: item.type, // 'file' or 'dir'
            downloadUrl: item.download_url,
            owner,
            repo
        }));

        res.json({ owner, repo, items });

    } catch (error) {
        console.error('GitHub API Error:', error.message);
        res.status(500).json({ 
            message: error.response?.data?.message || 'Error communicating with GitHub API. Ensure repository is public or credentials are correct.' 
        });
    }
};

// @desc    Fetch file content from GitHub raw
// @route   POST /api/github/file
// @access  Private
export const fetchFileContent = async (req, res) => {
    const { downloadUrl } = req.body;

    if (!downloadUrl) {
        return res.status(400).json({ message: 'Download URL is required' });
    }

    try {
        // Fetch raw file text
        const response = await axios.get(downloadUrl);
        
        // Handle JSON or non-string file responses
        const fileContent = typeof response.data === 'object' 
            ? JSON.stringify(response.data, null, 2) 
            : response.data;

        res.json({ content: fileContent });

    } catch (error) {
        console.error('GitHub File Fetch Error:', error.message);
        res.status(500).json({ message: 'Failed to retrieve file contents from GitHub' });
    }
};
