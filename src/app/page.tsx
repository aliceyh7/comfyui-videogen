'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FileUpload } from '../components/FileUpload';
import { ProgressBar } from '../components/ProgressBar';
import { generateVideo, getVideo, getVideoStatus } from '../lib/api';
import { ComfyWebSocket } from '../lib/websocket';

const CLIENT_ID = '846f4395-f41f-4068-bd20-a000f33715a5';

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState('');
  const [progress, setProgress] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [error, setError] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const webSocketRef = useRef<ComfyWebSocket | null>(null);

  // Initialize WebSocket connection
  useEffect(() => {
    webSocketRef.current = new ComfyWebSocket();
    const cleanup = webSocketRef.current.connect(CLIENT_ID, (progress) => {
      setProgress(progress);
    });

    return cleanup;
  }, []);

  const handleFileUpload = useCallback((uploadedFile: File) => {
    setFile(uploadedFile);
    setError('');
    setVideoUrl('');
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!file || !prompt) {
      setError('Please provide both an image and a prompt');
      return;
    }

    setIsGenerating(true);
    setError('');
    setVideoUrl('');

    try {
      // Generate video
      const result = await generateVideo(prompt, file.name);
      setProgress('Processing');

      // Start polling for status
      const pollStatus = async () => {
        try {
          const status = await getVideoStatus(result.prompt_id);
          console.log('Status:', status);
          
          if (status[result.prompt_id]?.status?.completed) {
            const filename = status[result.prompt_id].outputs['75'].images[0].filename;
            const videoBlob = await getVideo(filename);
            const url = URL.createObjectURL(videoBlob);
            setVideoUrl(url);
            setProgress('completed');
            return;
          }
          
          // If not complete, poll again after 2 seconds
          setTimeout(pollStatus, 2000);
        } catch (error) {
          console.error('Error polling status:', error);
          setError('Error checking video status');
        }
      };

      pollStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsGenerating(false);
      setProgress('');
    }
  };

  return (
    <main className="container mx-auto px-4 py-8 max-w-2xl">
      <h1 className="text-3xl font-bold text-center mb-8">Image to Video Generator</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label htmlFor="prompt" className="block text-sm font-medium text-gray-700 mb-2">
            Description
          </label>
          <textarea
            id="prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            rows={3}
            placeholder="Describe how you want the image to be animated..."
            required
          />
        </div>

        <FileUpload onFileUpload={handleFileUpload} />

        {file && (
          <div className="mt-4">
            <p className="text-sm text-gray-600">Selected file: {file.name}</p>
          </div>
        )}

        {error && (
          <div className="text-red-500 text-sm mt-2">
            {error}
          </div>
        )}

        {progress && <ProgressBar progress={progress} />}

        <button
          type="submit"
          disabled={isGenerating || !file || !prompt}
          className={`w-full py-2 px-4 rounded-md text-white font-medium
            ${isGenerating || !file || !prompt
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-700'}`}
        >
          {isGenerating ? 'Generating...' : 'Generate Video'}
        </button>
      </form>

      {videoUrl && (
        <div className="mt-8">
          <h2 className="text-xl font-semibold mb-4">Generated Video</h2>
          <video controls className="w-full rounded-lg shadow-lg mb-4">
            <source src={videoUrl} type="video/webp" />
            Your browser does not support the video tag.
          </video>
          <div className="flex justify-center">
            <a
              href={videoUrl}
              download="generated-video.webp"
              className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
            >
              Download Video
            </a>
          </div>
        </div>
      )}
    </main>
  );
}