import React, { useState, useCallback, ChangeEvent, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

const App = () => {
  const [topic, setTopic] = useState("");
  const [sectionTitles, setSectionTitles] = useState(Array(12).fill(""));
  const [sections, setSections] = useState(Array(12).fill(""));
  const [loading, setLoading] = useState(Array(12).fill(false));
  const [outlineLoading, setOutlineLoading] = useState(false);
  const [isGeneratingFull, setIsGeneratingFull] = useState(false);
  const [videoLength, setVideoLength] = useState(12); // in minutes
  const [imagePrompts, setImagePrompts] = useState(Array(12).fill([]));
  const [imagePromptsLoading, setImagePromptsLoading] = useState(
    Array(12).fill(false)
  );
  const [copiedState, setCopiedState] = useState({});
  const [ideas, setIdeas] = useState([]);
  const [ideasLoading, setIdeasLoading] = useState(false);

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const hasOutline = sectionTitles[0] !== "";

  const handleGenerateIdeas = async () => {
    setIdeasLoading(true);
    setIdeas([]);
    const prompt = `
You are an expert YouTube content strategist specializing in history channels with a high-virality, documentary style. Your task is to generate new video ideas based on a specific content strategy.

The channel's niche is similar to 'Boring History For Sleep' and focuses on deep dives into historical disasters.

**Content Strategy Guidelines:**
1.  **Disaster Database Research**: Focus on major natural disasters with significant historical impact (death tolls, economic consequences).
2.  **Scientific Literature Review**: Incorporate meteorological, geological, and climate history.
3.  **Human Story Collection**: Find compelling survivor accounts and personal stories.
4.  **Geographic Coverage**: Ensure a global representation of disasters.
5.  **Modern Relevance Assessment**: Connect historical events to modern concerns like climate change and preparedness.

**Your Task:**
Generate a list of 5 new, compelling video ideas. All generated titles MUST follow the exact, word-for-word format: "The Complete Story of History's Most deadliest ......", where you fill in the "......". Do not deviate from this prefix. Do not use alternative words like "Chronicle" or "Analysis".

**Output Format:**
You MUST output your response as a valid JSON array of objects. Do not include any other text, explanations, or markdown formatting. Each object in the array must have two keys: "title" (a string) and "virality_score" (a number).

Example output format:
[
  {"title": "The Complete Story of History's Most deadliest Volcanic Eruptions", "virality_score": 95},
  {"title": "The Complete Story of History's Most deadliest Tsunamis", "virality_score": 91}
]
`;

    try {
      const response: GenerateContentResponse = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: { role: "user", parts: [{ text: prompt }] },
        config: { responseMimeType: "application/json" },
      });
      const cleanedText = response.text.trim().replace(/```json|```/g, "");
      const generatedIdeas = JSON.parse(cleanedText);
      setIdeas(generatedIdeas);
    } catch (error) {
      console.error("Error generating ideas:", error);
      alert("Failed to generate ideas. Please check the console.");
    } finally {
      setIdeasLoading(false);
    }
  };

  const handleGenerateOutline = async () => {
    if (!topic) {
      alert("Please enter a topic first.");
      return;
    }
    setOutlineLoading(true);
    setSections(Array(12).fill(""));
    setImagePrompts(Array(12).fill([]));
    const prompt = `You are a YouTube scriptwriter for a history channel similar to 'Boring History For Sleep'. Your style is calm, narrative-driven, and focuses on the gritty, human reality of historical events.

    Based on the following video topic, generate a 12-part thematic outline. Each part of the outline should be a concise, evocative title for a script section. The titles should follow a logical progression, starting with an introduction to the setting, moving through the daily struggles and key aspects of the topic, and ending with a poignant conclusion.

    Video Topic: "${topic}"

    Output your response ONLY as a valid JSON array of 12 strings. Do not include any other text, explanations, or markdown formatting.

    Example for a topic like "Life as a Medieval Peasant":
    [
        "Introduction: The Unseen Majority",
        "The Cold Awakening",
        "A Grim Breakfast",
        "Hygiene & Attire: A World of Grime",
        "The Daily Grind: Sunrise to Sunset",
        "Health & Medicine: Surviving the Cure",
        "Social Order & Fear: God and the Lord",
        "Simple Pleasures: A Tavern's Respite",
        "Food & Famine: A Precarious Existence",
        "The Unseen World: Superstition and Folklore",
        "A Restless Sleep",
        "Conclusion: The Stubborn Legacy"
    ]
    `;
    try {
      const response: GenerateContentResponse = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: { role: "user", parts: [{ text: prompt }] },
        config: { responseMimeType: "application/json" },
      });
      const cleanedText = response.text.trim().replace(/```json|```/g, "");
      const titles = JSON.parse(cleanedText);
      if (Array.isArray(titles) && titles.length === 12) {
        setSectionTitles(titles);
      } else {
        throw new Error("Invalid outline format received.");
      }
    } catch (error) {
      console.error("Error generating outline:", error);
      alert("Failed to generate outline. Please try again.");
    } finally {
      setOutlineLoading(false);
    }
  };

  const handleRewriteOutline = () => {
    handleGenerateOutline();
  };

  const wordsPerMinute = 150;
  const wordCountPerSection = Math.round((videoLength * wordsPerMinute) / 12);

  const generateSection = useCallback(
    async (index) => {
      if (!topic || !sectionTitles[index]) {
        alert("Please generate an outline first.");
        return;
      }
      setLoading((prev) => {
        const next = [...prev];
        next[index] = true;
        return next;
      });
      try {
        const previousSectionContent = index > 0 ? sections[index - 1] : "";
        
        let prompt;

        if (index === 0) {
            prompt = `You are writing the VERY FIRST section for a YouTube script in the style of 'Boring History For Sleep'. The style is calm, soothing, narrative-driven, with dark humor and vivid, gritty details. Use the "you are there" perspective frequently.

            The overall video topic is: "${topic}"
            This first section is titled: "${sectionTitles[index]}"

            Your task is to write an engaging introduction of about ${wordCountPerSection} words. Start with a greeting like "hey guys tonight we begin..." or a similar calm opening. Set the scene and introduce the central theme of the video.

            **Style Example (Introduction):**
            'hey guys tonight we begin with something a little darker A time of plagues punishments and pottage We're diving into what life was really like during the Middle Ages Forget the castles and chivalry Hollywood sold you The truth you probably wouldn't last a single day...'

            Now, write the script for the section titled "${sectionTitles[index]}". Do not repeat the title in your response. Just write the script content.`;
        } else {
            prompt = `You are continuing a YouTube script in the style of 'Boring History For Sleep'. The style is calm, soothing, narrative-driven, with dark humor and vivid, gritty details.

            The overall video topic is: "${topic}"

            The content of the PREVIOUS section was:
            """
            ${previousSectionContent}
            """

            The title for the CURRENT section you are writing is: "${sectionTitles[index]}"

            Your task is to write the script for the current section of about ${wordCountPerSection} words. It MUST flow seamlessly from the previous section's content as part of a single, continuous narrative. Do NOT add a new introduction like "hey guys" or "welcome back". Just continue the story. Do not repeat the section title in your response.

            Write the script for "${sectionTitles[index]}" now.`;
        }
        
        const response: GenerateContentResponse = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: { role: "user", parts: [{ text: prompt }] },
        });
        setSections((prev) => {
          const next = [...prev];
          next[index] = response.text.trim();
          return next;
        });
      } catch (error) {
        console.error(`Error generating section ${index}:`, error);
        alert(`Failed to generate section ${index + 1}.`);
      } finally {
        setLoading((prev) => {
          const next = [...prev];
          next[index] = false;
          return next;
        });
      }
    },
    [topic, sectionTitles, videoLength, sections]
  );

  const handleGenerateFullScript = async () => {
    if (!topic || !hasOutline) {
      alert("Please generate an outline first.");
      return;
    }
    setIsGeneratingFull(true);
    setSections(Array(12).fill(""));
    setImagePrompts(Array(12).fill([]));

    for (let i = 0; i < 12; i++) {
        await generateSection(i);
    }

    setIsGeneratingFull(false);
  };

  const handleGenerateImagePrompts = async (index) => {
    const sectionContent = sections[index];
    if (!sectionContent) {
      alert("Please generate the script for this section first.");
      return;
    }

    setImagePromptsLoading((prev) => {
      const next = [...prev];
      next[index] = true;
      return next;
    });

    const prompt = `Based on the following script section for a history documentary, generate exactly 30 distinct, vivid, and cinematic image prompts suitable for an AI image generator like Midjourney or DALL-E. The style should be dark, gritty, hyper-realistic, and evocative of the historical period. Use keywords like 'cinematic lighting', 'hyper-detailed', 'photorealistic', 'dark fantasy', 'epic'. Avoid generic prompts.

**Script Section:**
"${sectionContent}"

**Output Format:**
Provide the output as a numbered list of strings. Do not add any other text, titles, or explanations.

Example:
1. A hyper-realistic portrait of a grimy medieval peasant waking up, straw in his hair, the morning light cutting through a dusty, smoke-filled hut, cinematic lighting, ultra-detailed.
2. A close-up shot of a rough wooden bowl filled with a lumpy, unappetizing pottage, steam rising, photorealistic, dark and gritty atmosphere.
3. An epic wide shot of a lone knight on horseback silhouetted against a stormy sky, dramatic clouds, dark fantasy style, highly detailed armor.
`;

    try {
      const response: GenerateContentResponse = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: { role: "user", parts: [{ text: prompt }] },
      });
      const prompts = response.text
        .trim()
        .split("\n")
        .map((p) => p.replace(/^\d+\.\s*/, ""));
      setImagePrompts((prev) => {
        const next = [...prev];
        next[index] = prompts;
        return next;
      });
    } catch (error) {
      console.error("Error generating image prompts:", error);
      alert("Failed to generate image prompts. Please check the console.");
    } finally {
      setImagePromptsLoading((prev) => {
        const next = [...prev];
        next[index] = false;
        return next;
      });
    }
  };

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedState((prev) => ({ ...prev, [id]: true }));
    setTimeout(() => setCopiedState((prev) => ({ ...prev, [id]: false })), 2000);
  };

  const handleDownloadScript = () => {
    const fullScript = sections.join("\n\n");
    const blob = new Blob([fullScript], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${topic.replace(/\s+/g, "_")}_script.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyAllPrompts = () => {
    const allPromptsText = imagePrompts.flat().join("\n");
    handleCopy(allPromptsText, "allPrompts");
  };

  const handleLengthChange = (e: ChangeEvent<HTMLInputElement>) => {
    let value = parseInt(e.target.value, 10);
    if (isNaN(value)) value = 5;
    if (value < 5) value = 5;
    if (value > 150) value = 150;
    setVideoLength(value);
  };

  const handleTopicSelect = (title) => {
    setTopic(title);
    setSectionTitles(Array(12).fill(""));
    setSections(Array(12).fill(""));
    setImagePrompts(Array(12).fill([]));
  };
  
  const totalWordCount = useMemo(() => {
    const allText = sections.join(" ");
    if (!allText) return 0;
    return allText.trim().split(/\s+/).filter(Boolean).length;
  }, [sections]);


  return (
    <div>
      <header>
        <h1>History Script Generator</h1>
        <p className="subtitle">
          Crafting captivating historical narratives for a modern audience.
        </p>
      </header>

      <div className="idea-generation-section">
        <h2>Need Inspiration?</h2>
        <button
          className="generate-ideas-button"
          onClick={handleGenerateIdeas}
          disabled={ideasLoading}
        >
          {ideasLoading ? (
            <>
              <span className="spinner"></span> Generating...
            </>
          ) : (
            "Generate Ideas"
          )}
        </button>
        {ideas.length > 0 && (
          <ul className="ideas-list">
            {ideas.map((idea, index) => (
              <li
                key={index}
                className="idea-item"
                onClick={() => handleTopicSelect(idea.title)}
              >
                <span>{idea.title}</span>
                <span className="virality-score">
                  {idea.virality_score}/100
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="controls">
        <input
          type="text"
          className="topic-input"
          value={topic}
          onChange={(e) => handleTopicSelect(e.target.value)}
          placeholder="Enter your historical topic or select an idea above..."
        />
        <div className="video-length-control">
          <label htmlFor="videoLength">
            Target Video Length: {videoLength} minutes
          </label>
          <div className="video-length-inputs">
            <input
              type="range"
              id="videoLength"
              min="5"
              max="150"
              value={videoLength}
              onChange={handleLengthChange}
            />
            <input
              type="number"
              min="5"
              max="150"
              value={videoLength}
              onChange={handleLengthChange}
              className="length-input-box"
            />
          </div>
        </div>
        <div className="outline-controls">
          <button
            onClick={handleGenerateOutline}
            disabled={!topic || outlineLoading}
          >
            {outlineLoading ? (
              <>
                <span className="spinner"></span> Generating Outline...
              </>
            ) : (
              "Generate Outline"
            )}
          </button>
          <button
            onClick={handleRewriteOutline}
            disabled={!hasOutline || outlineLoading}
          >
            Rewrite Outline
          </button>
        </div>
         <div className="main-actions-header">
            <div className="total-word-count">Total Word Count: {totalWordCount}</div>
         </div>
        <div className="main-actions">
          <button
            onClick={handleDownloadScript}
            disabled={sections.every((s) => s === "")}
          >
            Download Script (.txt)
          </button>
          <button
            onClick={handleCopyAllPrompts}
            disabled={imagePrompts.flat().length === 0}
            className={copiedState["allPrompts"] ? "copied" : ""}
          >
            {copiedState["allPrompts"] ? "Copied!" : "Copy All Prompts"}
          </button>
          <button
            className="full-script-button"
            onClick={handleGenerateFullScript}
            disabled={
              !hasOutline || isGeneratingFull || loading.some((l) => l)
            }
          >
            {isGeneratingFull ? (
              <>
                <span className="spinner"></span> Generating Full Script...
              </>
            ) : (
              "Generate Full Script"
            )}
          </button>
        </div>
      </div>

      <div className="script-container">
        {Array.from({ length: 12 }).map((_, index) => {
          const sectionWordCount = sections[index] ? sections[index].trim().split(/\s+/).filter(Boolean).length : 0;
          return(
            <div key={index} className="script-section">
              <div className="section-header">
                <h2 className={!sectionTitles[index] ? "placeholder-title" : ""}>
                  Part {index + 1}:{" "}
                  {sectionTitles[index] || "[Waiting for Outline...]"}
                </h2>
                <div className="section-meta">
                  {sectionWordCount > 0 && <span className="section-word-count">{sectionWordCount} words</span>}
                  <div className="section-actions">
                    <button
                      onClick={() => handleCopy(sections[index], `section-${index}`)}
                      disabled={!sections[index]}
                      className={copiedState[`section-${index}`] ? "copied" : ""}
                    >
                      {copiedState[`section-${index}`] ? "Copied!" : "Copy"}
                    </button>
                    <button
                      onClick={() => handleGenerateImagePrompts(index)}
                      disabled={!sections[index] || imagePromptsLoading[index]}
                    >
                      {imagePromptsLoading[index] ? (
                        <span className="spinner"></span>
                      ) : (
                        "Prompts"
                      )}
                    </button>
                    <button
                      onClick={() => generateSection(index)}
                      disabled={!hasOutline || loading[index] || isGeneratingFull}
                    >
                      {loading[index] ? <span className="spinner"></span> : "Write"}
                    </button>
                  </div>
                </div>
              </div>
              {loading[index] ? (
                <div className="loading-indicator">
                  <div className="spinner"></div>
                  <span>Writing...</span>
                </div>
              ) : (
                sections[index] && (
                  <div className="script-section-content">{sections[index]}</div>
                )
              )}

              {imagePromptsLoading[index] && (
                <div className="loading-indicator">
                  <div className="spinner"></div>
                  <span>Generating Image Prompts...</span>
                </div>
              )}

              {imagePrompts[index].length > 0 && (
                <div className="image-prompts-container">
                  <h3>Generated Image Prompts</h3>
                  <ul className="prompt-list">
                    {imagePrompts[index].map((prompt, pIndex) => (
                      <li key={pIndex} className="prompt-item">
                        {prompt}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  );
};

const container = document.getElementById("root");
const root = createRoot(container!);
root.render(<App />);
