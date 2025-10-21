const COMFY_API_URL = 'http://compute-01.colab.duke.edu:4560';
const COMFY_AUTH = 'Basic aW1hZ2UtZ2VuZXJhdG9yLXdlYmFwcDpJNnVSa0YxMW9xd3BFcmxVb3p5RA==';

export default async function handler(req, res) {
  if (req.method === 'POST') {
    try {
      const response = await fetch(`${COMFY_API_URL}/prompt`, {
        method: 'POST',
        headers: {
          'Authorization': COMFY_AUTH,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(req.body),
      });

      if (!response.ok) {
        // Try to read body for debugging
        let upstreamBody = '';
        try {
          upstreamBody = await response.text();
        } catch (e) {
          upstreamBody = `<failed to read upstream body: ${e}>`;
        }
        console.error('Comfy upstream error', { status: response.status, body: upstreamBody });
        return res.status(500).json({ error: 'Upstream Comfy error', status: response.status, body: upstreamBody });
      }

      const data = await response.json();
      return res.status(200).json(data);
    } catch (error) {
      console.error('Error:', error);
      return res.status(500).json({ error: 'Failed to generate video' });
    }
  }

  if (req.method === 'GET') {
    const { promptId, filename } = req.query;

    try {
      let url = COMFY_API_URL;
      if (promptId) {
        url += `/history/${promptId}`;
      } else if (filename) {
        url += `/view?filename=${filename}&subfolder=`;
      } else {
        return res.status(400).json({ error: 'Missing required parameters' });
      }

      const response = await fetch(url, {
        headers: {
          'Authorization': COMFY_AUTH,
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      if (filename) {
        const blob = await response.blob();
        const arrayBuffer = await blob.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        
        res.setHeader('Content-Type', response.headers.get('Content-Type') || 'video/webp');
        return res.send(buffer);
      }

      const data = await response.json();
      return res.status(200).json(data);
    } catch (error) {
      console.error('Error:', error);
      return res.status(500).json({ error: 'Failed to fetch data' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}