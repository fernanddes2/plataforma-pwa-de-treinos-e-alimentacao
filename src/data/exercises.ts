const lib: Record<string, string[]> = {
  Peito: ['Supino reto com barra', 'Supino reto com halteres', 'Supino inclinado com barra', 'Supino inclinado com halteres', 'Supino máquina', 'Crucifixo com halteres', 'Peck deck (voador)', 'Crossover', 'Flexão de braço', 'Paralelas'],
  Costas: ['Puxada frontal', 'Puxada com triângulo', 'Barra fixa', 'Remada curvada', 'Remada baixa', 'Remada unilateral com halter', 'Remada cavalinho', 'Remada máquina', 'Pulldown', 'Levantamento terra'],
  Ombros: ['Desenvolvimento com halteres', 'Desenvolvimento com barra', 'Desenvolvimento máquina', 'Elevação lateral', 'Elevação frontal', 'Crucifixo inverso', 'Face pull', 'Encolhimento'],
  Bíceps: ['Rosca direta', 'Rosca alternada', 'Rosca martelo', 'Rosca Scott', 'Rosca concentrada', 'Rosca na polia'],
  Tríceps: ['Tríceps pulley', 'Tríceps corda', 'Tríceps testa', 'Tríceps francês', 'Tríceps banco', 'Supino fechado'],
  Pernas: ['Agachamento livre', 'Agachamento hack', 'Agachamento búlgaro', 'Leg press 45°', 'Cadeira extensora', 'Mesa flexora', 'Cadeira flexora', 'Stiff', 'Afundo', 'Cadeira adutora', 'Panturrilha em pé', 'Panturrilha sentado'],
  Glúteos: ['Elevação pélvica', 'Cadeira abdutora', 'Glúteo na polia'],
  Core: ['Abdominal supra', 'Abdominal infra', 'Abdominal na polia', 'Prancha', 'Abdominal oblíquo', 'Extensão lombar'],
}
export const MUSCLES = Object.keys(lib)
export const EXERCISES = Object.entries(lib).flatMap(([muscle, names]) => names.map(name => ({ name, muscle })))
