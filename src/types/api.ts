export interface GenerateVideoRequest {
  prompt: string;
  imageName: string;
}

export interface GenerateVideoResponse {
  promptId: string;
}

export interface VideoHistoryResponse {
  outputs: {
    '75': {
      videos: {
        filename: string;
        subfolder: string;
        type: 'output';
      }[];
    };
  };
  status: {
    status_str: string;
    completed: boolean;
  };
}

export interface ComfyUIWorkflow {
  prompt: {
    [key: string]: {
      inputs: Record<string, any>;
      class_type: string;
      _meta?: {
        title: string;
      };
    };
  };
}