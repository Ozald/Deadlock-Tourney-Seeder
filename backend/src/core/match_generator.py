import random
import itertools

def generate_teams(player_list):
    if not player_list:
        raise ValueError("Player list is empty.")

    if len(player_list) % 2 != 0:
        raise ValueError("Player count must be even to make balanced teams.")

    if len(player_list) > 12:
        raise ValueError("Maximum player limit for balancing is 12.")

    best_split = None       # Stores the best possible seeding for the tourney
    smallest_diff = float("inf")

    random.shuffle(player_list)

    for teamA in itertools.combinations(player_list, len(player_list) // 2):
        teamB = [player for player in player_list if player not in teamA]

        sumA = sum(player["weighted_mmr"] for player in teamA)
        sumB = sum(player["weighted_mmr"] for player in teamB)

        diff = abs(sumA - sumB)

        if diff < smallest_diff:
            smallest_diff = diff
            best_split = {
                "team_A" : teamA,
                "team_B" : teamB,
                "total_mmr_A" : sumA,
                "total_mmr_B" : sumB,
                "diff" : diff
            }

            # Found best split possible
            if diff == 0:
                break

    return best_split