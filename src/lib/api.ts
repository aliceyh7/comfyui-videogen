import type { ComfyUIWorkflow } from '@/types/api';

export async function generateVideo(prompt: string, imageName: string) {
  const workflow = getWorkflowTemplate();
  workflow.prompt['80'].inputs.prompt = prompt;
  workflow.prompt['83'].inputs.image = imageName;

  const response = await fetch('/api/comfy', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(workflow),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '<no body>');
    throw new Error(`Failed to generate video: ${response.status} ${text}`);
  }

  // Comfy returns a prompt_id field per their API; return that directly
  const data = await response.json();
  return data;
}

export async function getVideoStatus(promptId: string) {
  const response = await fetch(`/api/comfy?promptId=${promptId}`);

  if (!response.ok) {
    const text = await response.text().catch(() => '<no body>');
    throw new Error(`Failed to get video status: ${response.status} ${text}`);
  }

  const data = await response.json();

  // The Comfy history endpoint returns an object keyed by prompt id
  // e.g., { "<promptId>": { outputs: { '75': { images: [...] } }, status: { completed: true }}}
  const entry = data[promptId] || data;

  const outputs75 = entry?.outputs?.['75'];
  const filename = outputs75?.images?.[0]?.filename || null;
  const completed = !!entry?.status?.completed;
  const statusStr = entry?.status?.status_str || null;

  return { completed, filename, statusStr, raw: entry };
}

export async function getVideo(filename: string) {
  const response = await fetch(`/api/comfy?filename=${filename}`);

  if (!response.ok) {
    throw new Error(`Failed to get video: ${response.statusText}`);
  }

  return response.blob();
}

function getWorkflowTemplate(): ComfyUIWorkflow {
  return {
    prompt: {
      '10': {
        inputs: {
          vae_name: 'hunyuan_video_vae_bf16.safetensors',
        },
        class_type: 'VAELoader',
        _meta: {
          title: 'Load VAE',
        },
      },
      '11': {
        inputs: {
          clip_name1: 'clip_l.safetensors',
          clip_name2: 'llava_llama3_fp8_scaled.safetensors',
          type: 'hunyuan_video',
          device: 'default',
        },
        class_type: 'DualCLIPLoader',
        _meta: {
          title: 'DualCLIPLoader',
        },
      },
      '12': {
        inputs: {
          unet_name: 'hunyuan_video/hunyuan_video_image_to_video_720p_bf16.safetensors',
          weight_dtype: 'fp8_e4m3fn',
        },
        class_type: 'UNETLoader',
        _meta: {
          title: 'Load Diffusion Model',
        },
      },
      '13': {
        inputs: {
          noise: ['25', 0],
          guider: ['22', 0],
          sampler: ['16', 0],
          sigmas: ['17', 0],
          latent_image: ['78', 1],
        },
        class_type: 'SamplerCustomAdvanced',
        _meta: {
          title: 'SamplerCustomAdvanced',
        },
      },
      '16': {
        inputs: {
          sampler_name: 'euler',
        },
        class_type: 'KSamplerSelect',
        _meta: {
          title: 'KSamplerSelect',
        },
      },
      '17': {
        inputs: {
          scheduler: 'simple',
          steps: 20,
          denoise: 1,
          model: ['12', 0],
        },
        class_type: 'BasicScheduler',
        _meta: {
          title: 'BasicScheduler',
        },
      },
      '22': {
        inputs: {
          model: ['67', 0],
          conditioning: ['26', 0],
        },
        class_type: 'BasicGuider',
        _meta: {
          title: 'BasicGuider',
        },
      },
      '25': {
        inputs: {
          noise_seed: 571037022116709,
        },
        class_type: 'RandomNoise',
        _meta: {
          title: 'RandomNoise',
        },
      },
      '26': {
        inputs: {
          guidance: 4,
          conditioning: ['78', 0],
        },
        class_type: 'FluxGuidance',
        _meta: {
          title: 'FluxGuidance',
        },
      },
      '67': {
        inputs: {
          shift: 5,
          model: ['12', 0],
        },
        class_type: 'ModelSamplingSD3',
        _meta: {
          title: 'ModelSamplingSD3',
        },
      },
      '73': {
        inputs: {
          tile_size: 256,
          overlap: 128,
          temporal_size: 64,
          temporal_overlap: 16,
          samples: ['13', 0],
          vae: ['10', 0],
        },
        class_type: 'VAEDecodeTiled',
        _meta: {
          title: 'VAE Decode (Tiled)',
        },
      },
      '75': {
        inputs: {
          filename_prefix: 'ComfyUI',
          fps: 24,
          lossless: false,
          quality: 90,
          method: 'default',
          images: ['73', 0],
        },
        class_type: 'SaveAnimatedWEBP',
        _meta: {
          title: 'SaveAnimatedWEBP',
        },
      },
      '78': {
        inputs: {
          width: 720,
          height: 720,
          length: 45,
          batch_size: 1,
          guidance_type: 'v1 (concat)',
          positive: ['80', 0],
          vae: ['10', 0],
          start_image: ['83', 0],
        },
        class_type: 'HunyuanImageToVideo',
        _meta: {
          title: 'HunyuanImageToVideo',
        },
      },
      '80': {
        inputs: {
          prompt: '',
          image_interleave: 4,
          clip: ['11', 0],
          clip_vision_output: ['81', 0],
        },
        class_type: 'TextEncodeHunyuanVideo_ImageToVideo',
        _meta: {
          title: 'Text Encode Hunyuan Video (ImageToVideo)',
        },
      },
      '81': {
        inputs: {
          crop: 'none',
          clip_vision: ['82', 0],
          image: ['83', 0],
        },
        class_type: 'CLIPVisionEncode',
        _meta: {
          title: 'CLIP Vision Encode',
        },
      },
      '82': {
        inputs: {
          clip_name: 'llava_llama3_vision.safetensors',
        },
        class_type: 'CLIPVisionLoader',
        _meta: {
          title: 'Load CLIP Vision',
        },
      },
      '83': {
        inputs: {
          image: '',
        },
        class_type: 'LoadImage',
        _meta: {
          title: 'Load Image',
        },
      },
    },
  };
}